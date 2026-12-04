import { sealBytes } from '../crypto/sealBytes.ts';
import { unsealBytes } from '../crypto/unsealBytes.ts';
import { utf8 } from '../crypto/utf8.ts';
import { IDB_DATA_NAME, IDB_DATA_VERSION } from './config.ts';
import { type Attachment, type BlobRow, type Change, ChangeType, type Engine, type MessageRow } from './engineTypes.ts';

// The stores of the database. Names and ids are random or ours (contact ids, message ids, numbers); everything else
// is encrypted with the data key, with where it is saved bound in, so nothing can be moved to another place.
const VALUES = 'values';
const MESSAGES = 'messages';
const ATTACHMENTS = 'attachments';
const BLOBS = 'blobs';
const PIECES = 'pieces';
const MAP = 'map';
const ALL = [VALUES, MESSAGES, ATTACHMENTS, BLOBS, PIECES, MAP];

// A message as saved: its place in plain (to read a chat in order), its time and content encrypted.
type StoredRow = { chat: string; id: string; pos: number; box: Uint8Array<ArrayBuffer> };
type StoredBlob = { id: string; box: Uint8Array<ArrayBuffer> };

// One step of a write, ready to run inside the transaction (everything encrypted beforehand: the transaction
// would end while it waits for encryption).
type Step = (stores: (name: string) => IDBObjectStore) => void;

const decoder = new TextDecoder();

const context = {
  value: (name: number) => utf8(`v\n${name}`),
  message: (chat: string, id: string) => utf8(`m\n${chat}\n${id}`),
  blob: (id: string) => utf8(`b\n${id}`),
  map: (id: string) => utf8(`p\n${id}`),
};

// Every key of a chat (or blob): [chat] sorts before [chat, anything], and [chat, []] after it (arrays sort after
// strings and numbers).
const under = (first: string) => IDBKeyRange.bound([first], [first, []]);

const done = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const openDb = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const request = indexedDB.open(IDB_DATA_NAME, IDB_DATA_VERSION);

  request.onupgradeneeded = () => {
    const db = request.result;

    db.createObjectStore(VALUES);
    db.createObjectStore(MESSAGES, { keyPath: ['chat', 'id'] }).createIndex('order', ['chat', 'pos']);
    db.createObjectStore(ATTACHMENTS, { keyPath: ['chat', 'message'] }).createIndex('blob', 'blob');
    db.createObjectStore(BLOBS, { keyPath: 'id' });
    db.createObjectStore(PIECES);
    db.createObjectStore(MAP);
  };
  request.onsuccess = () => {
    const db = request.result;

    // Deleting the database (a reset in another tab, or wipeIdb) waits for this connection: let it go.
    db.onversionchange = () => db.close();
    resolve(db);
  };
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('The saved data is held by another tab'));
});

// Opens the IndexedDB engine, encrypting with `key` (the data key).
export const createIdbEngine = async (key: CryptoKey): Promise<Engine> => {
  const db = await openDb();

  const read = async <T>(name: string, action: (stores: (name: string) => IDBObjectStore) => Promise<T>) => {
    const tx = db.transaction(name, 'readonly');

    return action(name => tx.objectStore(name));
  };

  const open = async (sealed: Uint8Array<ArrayBuffer>, where: Uint8Array<ArrayBuffer>) => decoder.decode(
    await unsealBytes(key, sealed, where),
  );

  // Distinct first parts of a store's [first, second] keys, without reading the values.
  const firsts = (store: string): Promise<string[]> => new Promise((resolve, reject) => {
    const found: string[] = [];
    const request = db.transaction(store, 'readonly').objectStore(store).openKeyCursor();

    request.onsuccess = () => {
      const cursor = request.result;

      if (!cursor) {
        resolve(found);

        return;
      }

      const first = (cursor.key as [string, unknown])[0];

      found.push(first);
      cursor.continue([first, []]);
    };
    request.onerror = () => reject(request.error);
  });

  const prepare = async (change: Change): Promise<Step[]> => {
    switch (change.type) {
      case ChangeType.SetValue: {
        const sealed = await sealBytes(key, utf8(change.value), context.value(change.name));

        return [stores => stores(VALUES).put(sealed, change.name)];
      }
      case ChangeType.PutMessages: {
        const rows = await Promise.all(change.rows.map(async (row): Promise<StoredRow> => ({
          chat: change.chat,
          id: row.id,
          pos: row.pos,
          box: await sealBytes(key, utf8(`${row.at}\n${row.data}`), context.message(change.chat, row.id)),
        })));

        return [stores => rows.forEach(row => stores(MESSAGES).put(row))];
      }
      case ChangeType.DeleteMessages:
        return [stores => change.ids.forEach(id => stores(MESSAGES).delete([change.chat, id]))];
      case ChangeType.DeleteChat:
        return [(stores) => {
          stores(MESSAGES).delete(under(change.chat));
          stores(ATTACHMENTS).delete(under(change.chat));
        }];
      case ChangeType.Attach:
        return [stores => stores(ATTACHMENTS).put({ ...change.attachment })];
      case ChangeType.Detach:
        return [stores => stores(ATTACHMENTS).delete([change.chat, change.message])];
      case ChangeType.PutBlob: {
        const { id, size, count } = change.blob;
        const box = await sealBytes(key, utf8(JSON.stringify({ size, count })), context.blob(id));
        const stored: StoredBlob = { id, box };

        return [stores => stores(BLOBS).put(stored)];
      }
      case ChangeType.DeleteBlob:
        return [stores => stores(BLOBS).delete(change.id)];
      case ChangeType.PutMapPiece: {
        const sealed = await sealBytes(key, change.bytes, context.map(change.id));

        return [stores => stores(MAP).put(sealed, change.id)];
      }
      case ChangeType.DeleteMapPieces:
        return [stores => change.ids.forEach(id => stores(MAP).delete(id))];
      case ChangeType.ClearMap:
        return [stores => stores(MAP).clear()];
      default:
        throw new Error('Unknown change');
    }
  };

  // Runs every step in one transaction: all of them happen, or none.
  const commit = (names: string[], steps: Step[]): Promise<void> => new Promise((resolve, reject) => {
    const tx = db.transaction(names, 'readwrite');

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Saving was cancelled.'));

    try {
      steps.forEach(step => step(name => tx.objectStore(name)));
    } catch (err) {
      tx.abort();
      reject(err);
    }
  });

  return {
    value: name => read(VALUES, async (stores) => {
      const sealed = await done(stores(VALUES).get(name)) as Uint8Array<ArrayBuffer> | undefined;

      return sealed ? open(sealed, context.value(name)) : null;
    }),
    chats: async () => [...new Set([...await firsts(MESSAGES), ...await firsts(ATTACHMENTS)])],
    messages: async (chat) => {
      const range = IDBKeyRange.bound([chat, -Infinity], [chat, Infinity]);
      const stored = await read(MESSAGES, stores => done(stores(MESSAGES).index('order').getAll(range))) as StoredRow[];
      const rows = await Promise.all(stored.map(async (row): Promise<MessageRow | null> => {
        try {
          const text = await open(row.box, context.message(chat, row.id));
          const cut = text.indexOf('\n');

          return { id: row.id, pos: row.pos, at: Number(text.slice(0, cut)), data: text.slice(cut + 1) };
        } catch (err) {
          console.error('A saved message could not be read', err);

          return null;
        }
      }));

      return rows.filter((row): row is MessageRow => row !== null);
    },
    attachments: () => read(ATTACHMENTS, stores => done(stores(ATTACHMENTS).getAll())) as Promise<Attachment[]>,
    blobs: async () => {
      const stored = await read(BLOBS, stores => done(stores(BLOBS).getAll())) as StoredBlob[];
      const rows = await Promise.all(stored.map(async ({ id, box }): Promise<BlobRow | null> => {
        try {
          const { size, count } = JSON.parse(await open(box, context.blob(id))) as Omit<BlobRow, 'id'>;

          return { id, size, count };
        } catch {
          return null;
        }
      }));

      return rows.filter((row): row is BlobRow => row !== null);
    },
    pieceOwners: () => firsts(PIECES),
    piece: async (blob, n) => {
      const piece = await read(PIECES, stores => done(stores(PIECES).get([blob, n])));

      return piece instanceof Uint8Array ? piece as Uint8Array<ArrayBuffer> : null;
    },
    mapPieceIds: async () => (await read(MAP, stores => done(stores(MAP).getAllKeys()))).map(String),
    mapPiece: async (id) => {
      const sealed = await read(MAP, stores => done(stores(MAP).get(id))) as Uint8Array<ArrayBuffer> | undefined;

      return sealed ? new Uint8Array(await unsealBytes(key, sealed, context.map(id))) : null;
    },
    write: async (changes) => {
      if (!changes.length) {
        return;
      }

      const steps: Step[] = [];

      for (const change of changes) {
        steps.push(...await prepare(change));
      }

      await commit(ALL, steps);
    },
    putPieces: (blob, first, pieces) => commit([PIECES], [(stores) => {
      pieces.forEach((piece, i) => stores(PIECES).put(piece, [blob, first + i]));
    }]),
    deletePieces: blobs => (blobs.length
      ? commit([PIECES], [stores => blobs.forEach(blob => stores(PIECES).delete(under(blob)))])
      : Promise.resolve()),
    close: () => db.close(),
  };
};
