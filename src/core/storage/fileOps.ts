import { sealBytes } from '../crypto/sealBytes.ts';
import { unsealBytes } from '../crypto/unsealBytes.ts';
import { FILE_CHUNK } from '../history/config.ts';
import { filePieceContext } from '../history/filePieceContext.ts';
import {
  FILE_OPEN_MS,
  FILES_DIR,
  IDB_FILES_NAME,
  IDB_FILES_VERSION,
  MAX_OPEN_FILES,
  PIECE_SEAL_EXTRA,
  PIECES_PER_WRITE,
} from './config.ts';
import type { FileShape } from './fileTypes.ts';
import { MissingPiece } from './MissingPiece.ts';
import { StoreKind } from './StoreKind.ts';
import { whileHeld } from './whileHeld.ts';

// The browser's synchronous file access, only in workers (not in TypeScript's page types).
type SyncHandle = {
  read: (buffer: Uint8Array, options: { at: number }) => number;
  write: (buffer: Uint8Array, options: { at: number }) => number;
  truncate: (size: number) => void;
  getSize: () => number;
  flush: () => void;
  close: () => void;
};
type SyncFile = FileSystemFileHandle & { createSyncAccessHandle: () => Promise<SyncHandle> };

const PIECES = 'pieces';
// Where piece n starts in a content's file: every piece before it is whole.
const STRIDE = FILE_CHUNK + PIECE_SEAL_EXTRA;

const sealedLength = ({ size, count }: FileShape, n: number) => (
  (n < count - 1 ? FILE_CHUNK : size - (count - 1) * FILE_CHUNK) + PIECE_SEAL_EXTRA
);

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');

const done = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const committed = (tx: IDBTransaction): Promise<void> => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error ?? new Error('Saving was cancelled.'));
});

const isMissing = (err: unknown) => (err as DOMException | null)?.name === 'NotFoundError';

// Every piece of a content: [blob] sorts before [blob, n], and [blob, []] after it.
const under = (blob: string) => IDBKeyRange.bound([blob], [blob, []]);

// What saves, reads and fingerprints files' content, in the file worker (or on the page where there are no
// workers). Each piece is encrypted with the data key, bound to its content id and number (filePieceContext), so
// pieces move between the two places as they are. Work on one content runs one step at a time.
export const createFileOps = () => {
  let key: CryptoKey | null = null;
  let place = StoreKind.IndexedDb;
  // Files still being copied from IndexedDB to their files (moving to SQLite): read from IndexedDB until copied.
  let moving = false;
  // Contents removed while moving: not copied any more, so their files don't come back.
  const removed = new Set<string>();
  let idb: Promise<IDBDatabase> | null = null;
  const locks = new Map<string, Promise<unknown>>();
  // Contents' files left open for a moment (see FILE_OPEN_MS), the one used last at the end. While a file is open
  // nothing else can open or delete it, so whatever deletes one lets go of it first.
  const openFiles = new Map<string, { handle: SyncHandle; timer: ReturnType<typeof setTimeout> }>();

  const locked = <T>(blob: string, job: () => Promise<T>): Promise<T> => {
    const result = (locks.get(blob) ?? Promise.resolve()).then(job);
    const tail = result.catch(() => undefined);

    locks.set(blob, tail);
    void tail.then(() => {
      if (locks.get(blob) === tail) {
        locks.delete(blob);
      }
    });

    return result;
  };

  const letGo = (blob: string) => {
    const entry = openFiles.get(blob);

    if (entry) {
      clearTimeout(entry.timer);
      openFiles.delete(blob);
      entry.handle.close();
    }
  };

  // Keeps `handle` open for the next piece, and closes the one used longest ago when there are too many.
  const keepOpen = (blob: string, handle: SyncHandle) => {
    clearTimeout(openFiles.get(blob)?.timer);
    openFiles.delete(blob);
    openFiles.set(blob, { handle, timer: setTimeout(() => letGo(blob), FILE_OPEN_MS) });

    if (openFiles.size > MAX_OPEN_FILES) {
      letGo([...openFiles.keys()][0]);
    }
  };

  const dataKey = () => key ?? (() => {
    throw new Error('Saved files: not open');
  })();

  const database = (): Promise<IDBDatabase> => {
    idb ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(IDB_FILES_NAME, IDB_FILES_VERSION);

      request.onupgradeneeded = () => request.result.createObjectStore(PIECES);
      request.onsuccess = () => {
        const db = request.result;

        // Deleting the database (wipeIdb) waits for this connection: let it go.
        db.onversionchange = () => {
          db.close();
          idb = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        idb = null;
        reject(request.error);
      };
    });

    return idb;
  };

  // Looked up each time: a wipe may have deleted the folder.
  const folder = async (create: boolean) => (await navigator.storage.getDirectory())
    .getDirectoryHandle(FILES_DIR, { create });

  // Uses a content's file (null: there is none). `use` never waits for anything, so a file is only ever closed
  // between two uses.
  const withFile = async <T>(blob: string, create: boolean, use: (handle: SyncHandle) => T): Promise<T | null> => {
    let handle = openFiles.get(blob)?.handle;

    if (!handle) {
      try {
        const file = await (await folder(create)).getFileHandle(blob, { create }) as SyncFile;

        handle = await whileHeld(() => file.createSyncAccessHandle());
      } catch (err) {
        if (!create && isMissing(err)) {
          return null;
        }

        throw err;
      }
    }

    keepOpen(blob, handle);

    try {
      return use(handle);
    } catch (err) {
      // No room left, or the file is gone: the next use starts afresh.
      letGo(blob);
      throw err;
    }
  };

  const seal = async (blob: string, n: number, last: boolean, plain: BufferSource) => sealBytes(
    dataKey(),
    plain,
    filePieceContext(blob, n, last),
  );

  // The sealed piece as saved in `where`, or null.
  const sealedPiece = async (shape: FileShape, n: number, where: StoreKind) => {
    if (where === StoreKind.IndexedDb) {
      const db = await database();
      const piece = await done(db.transaction(PIECES, 'readonly').objectStore(PIECES).get([shape.blob, n]));

      return piece instanceof Uint8Array ? piece as Uint8Array<ArrayBuffer> : null;
    }

    return withFile(shape.blob, false, (handle) => {
      const piece = new Uint8Array(sealedLength(shape, n));

      return handle.read(piece, { at: n * STRIDE }) === piece.length ? piece : null;
    });
  };

  const putSealed = async (blob: string, first: number, pieces: Uint8Array<ArrayBuffer>[], where: StoreKind) => {
    if (where === StoreKind.IndexedDb) {
      const tx = (await database()).transaction(PIECES, 'readwrite');

      pieces.forEach((piece, i) => tx.objectStore(PIECES).put(piece, [blob, first + i]));
      await committed(tx);

      return;
    }

    await withFile(blob, true, (handle) => {
      pieces.forEach((piece, i) => handle.write(piece, { at: (first + i) * STRIDE }));
      handle.flush();
    });
  };

  return {
    open: (opened: CryptoKey, where: StoreKind, move: boolean) => {
      key = opened;
      place = where;
      moving = move && where === StoreKind.Sqlite;
      removed.clear();

      return null;
    },
    // SHA-256 of each FILE_CHUNK piece, then of that list: the same content always gives the same fingerprint,
    // read one piece at a time.
    fingerprint: async (file: Blob) => {
      const count = Math.ceil(file.size / FILE_CHUNK);
      const list = new Uint8Array(count * 32);

      for (let n = 0; n < count; n += 1) {
        const piece = await file.slice(n * FILE_CHUNK, (n + 1) * FILE_CHUNK).arrayBuffer();

        list.set(new Uint8Array(await crypto.subtle.digest('SHA-256', piece)), n * 32);
      }

      return hex(await crypto.subtle.digest('SHA-256', list));
    },
    // Saves a file's content under `blob`, piece by piece; resolves with how many pieces.
    write: (blob: string, file: Blob) => locked(blob, async () => {
      const count = Math.ceil(file.size / FILE_CHUNK);

      for (let first = 0; first < count; first += PIECES_PER_WRITE) {
        const pieces: Uint8Array<ArrayBuffer>[] = [];

        for (let n = first; n < Math.min(count, first + PIECES_PER_WRITE); n += 1) {
          const plain = await file.slice(n * FILE_CHUNK, (n + 1) * FILE_CHUNK).arrayBuffer();

          pieces.push(await seal(blob, n, n === count - 1, plain));
        }

        await putSealed(blob, first, pieces, place);
      }

      return count;
    }),
    // One whole piece; `last`: none comes after it. In any order.
    writePiece: (blob: string, n: number, last: boolean, plain: Uint8Array<ArrayBuffer>) => locked(blob, async () => {
      await putSealed(blob, n, [await seal(blob, n, last, plain)], place);

      return null;
    }),
    // Pieces asked for together are decrypted side by side: only the reading runs one step at a time.
    read: async (shape: FileShape, n: number) => {
      const valid = n >= 0 && n < shape.count;
      const sealed = await locked(shape.blob, async () => (valid ? await sealedPiece(shape, n, place) : null)
        ?? (valid && moving ? await sealedPiece(shape, n, StoreKind.IndexedDb) : null));

      if (!sealed) {
        throw new MissingPiece(`Saved files: piece ${n} missing`);
      }

      return unsealBytes(dataKey(), sealed, filePieceContext(shape.blob, n, n === shape.count - 1));
    },
    // How many whole pieces of a content are saved in `where`. Asked only of one written whole: a piece is missing
    // only where a move was cut short, and that goes from the first on.
    have: (shape: FileShape, where: StoreKind) => locked(shape.blob, async () => {
      if (where === StoreKind.IndexedDb) {
        const db = await database();

        return done(db.transaction(PIECES, 'readonly').objectStore(PIECES).count(under(shape.blob)));
      }

      const size = await withFile(shape.blob, false, handle => handle.getSize()) ?? 0;
      const whole = Math.min(shape.count, Math.floor(size / STRIDE));

      return whole === shape.count - 1 && size >= whole * STRIDE + sealedLength(shape, whole) ? shape.count : whole;
    }),
    // Moves `count` pieces from `first` from IndexedDB to the content's file, as they are (moving to SQLite): written
    // there, then deleted from IndexedDB, in one step of this content's, so a read finds each piece in one place or
    // the other. A piece that was lost stays missing (the file shows as damaged, as it would have); nothing is copied
    // of content removed meanwhile. Resolves with how many pieces were copied.
    copy: (shape: FileShape, first: number, count: number) => locked(shape.blob, async () => {
      if (removed.has(shape.blob)) {
        return 0;
      }

      const end = Math.min(shape.count, first + count);
      let copied = 0;

      for (let n = first; n < end; n += 1) {
        const piece = await sealedPiece(shape, n, StoreKind.IndexedDb);

        if (piece) {
          await putSealed(shape.blob, n, [piece], StoreKind.Sqlite);
          copied += 1;
        }
      }

      const tx = (await database()).transaction(PIECES, 'readwrite');

      tx.objectStore(PIECES).delete(IDBKeyRange.bound([shape.blob, first], [shape.blob, end], false, true));
      await committed(tx);

      return copied;
    }),
    // The contents that have something saved in `where`.
    owners: async (where: StoreKind): Promise<string[]> => {
      if (where === StoreKind.Sqlite) {
        const names: string[] = [];
        const dir = await folder(false).catch(() => null);

        for await (const name of dir ? (dir as unknown as { keys: () => AsyncIterable<string> }).keys() : []) {
          names.push(name);
        }

        return names;
      }

      const db = await database();

      return new Promise((resolve, reject) => {
        const found: string[] = [];
        const request = db.transaction(PIECES, 'readonly').objectStore(PIECES).openKeyCursor();

        request.onsuccess = () => {
          const cursor = request.result;

          if (!cursor) {
            resolve(found);

            return;
          }

          const first = (cursor.key as [string, number])[0];

          found.push(first);
          cursor.continue([first, []]);
        };
        request.onerror = () => reject(request.error);
      });
    },
    remove: async (where: StoreKind, blobs: string[]) => {
      if (moving) {
        blobs.forEach(blob => removed.add(blob));
      }

      await Promise.all(blobs.map(blob => locked(blob, async () => {
        if (where === StoreKind.IndexedDb) {
          const tx = (await database()).transaction(PIECES, 'readwrite');

          tx.objectStore(PIECES).delete(under(blob));
          await committed(tx);
        } else {
          const dir = await folder(false).catch(() => null);

          letGo(blob);
          await whileHeld(async () => dir?.removeEntry(blob).catch((err: unknown) => {
            if (!isMissing(err)) {
              throw err;
            }
          }));
        }
      })));

      return null;
    },
    close: () => {
      [...openFiles.keys()].forEach(letGo);
      key = null;
      void idb?.then(db => db.close()).catch(() => undefined);
      idb = null;

      return null;
    },
  };
};
