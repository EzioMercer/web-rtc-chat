import { AppError } from '../i18n/AppError.ts';
import { createFileOps } from './fileOps.ts';
import { type FileAnswer, FileOp, type FileReply, type FileRequest, type FileShape } from './fileTypes.ts';
import { MissingPiece } from './MissingPiece.ts';
import { StoreKind } from './StoreKind.ts';

type Waiting = { resolve: (answer: FileAnswer) => void; reject: (err: Error) => void };

let worker: Worker | null = null;
// Where workers can't run (or the file worker couldn't start), the same work on the page: then the data is in
// IndexedDB, as SQLite needs a worker too.
let inPlace: ReturnType<typeof createFileOps> | null = null;
let opened: { key: CryptoKey; place: StoreKind; moving: boolean } | null = null;
let next = 0;
const waiting = new Map<number, Waiting>();

const missing = () => new AppError('file.missing');

const here = () => opened?.place ?? StoreKind.IndexedDb;

const stop = (err = new Error('Saved files: stopped')) => {
  waiting.forEach(({ reject }) => reject(err));
  waiting.clear();
  worker?.terminate();
  worker = null;
};

const start = (): Worker | null => {
  if (worker || inPlace || typeof Worker !== 'function') {
    return worker;
  }

  const started = new Worker(new URL('./fileWorker.ts', import.meta.url), { type: 'module' });

  started.onmessage = ({ data }: MessageEvent<FileReply>) => {
    const entry = waiting.get(data.id);

    waiting.delete(data.id);

    if ('error' in data) {
      entry?.reject(data.missing ? missing() : new Error(data.error));
    } else {
      entry?.resolve(data.answer);
    }
  };
  started.onerror = (event) => {
    event.preventDefault();
    stop(new Error(`Saved files: the worker could not start (${event.message || 'worker error'})`));
    inPlace = createFileOps();
  };
  worker = started;

  if (opened) {
    next += 1;
    started.postMessage({ id: next, request: { op: FileOp.Open, ...opened } });
  }

  return started;
};

const runInPlace = async (ops: ReturnType<typeof createFileOps>, request: FileRequest): Promise<FileAnswer> => {
  try {
    switch (request.op) {
      case FileOp.Open:
        return ops.open(request.key, request.place, request.moving);
      case FileOp.Fingerprint:
        return await ops.fingerprint(request.file);
      case FileOp.Write:
        return await ops.write(request.blob, request.file);
      case FileOp.WritePiece:
        return await ops.writePiece(request.blob, request.n, request.last, request.plain);
      case FileOp.Read:
        return await ops.read(request.shape, request.n);
      case FileOp.Have:
        return await ops.have(request.shape, request.place);
      case FileOp.Copy:
        return await ops.copy(request.shape, request.first, request.count);
      case FileOp.Owners:
        return await ops.owners(request.place);
      case FileOp.Remove:
        return await ops.remove(request.place, request.blobs);
      case FileOp.Close:
        return ops.close();
      default:
        throw new Error('Saved files: bad request');
    }
  } catch (err) {
    throw err instanceof MissingPiece ? missing() : err;
  }
};

const send = async <T extends FileAnswer>(request: FileRequest): Promise<T> => {
  // A read still asked for after everything was deleted would make the database again, empty. A fingerprint needs none.
  if (!opened && request.op !== FileOp.Fingerprint) {
    throw new Error('Saved files: closed');
  }

  const running = start();

  if (!running) {
    if (!inPlace) {
      inPlace = createFileOps();

      if (opened && request.op !== FileOp.Open) {
        inPlace.open(opened.key, opened.place, opened.moving);
      }
    }

    return await runInPlace(inPlace, request) as T;
  }

  return new Promise((resolve, reject) => {
    next += 1;
    waiting.set(next, { resolve: resolve as (answer: FileAnswer) => void, reject });
    running.postMessage({ id: next, request });
  });
};

// Files' saved content (see fileOps), in the file worker. Each content has a random id (its "blob") and is saved in
// one place: with SQLite, a file of its own in the browser's private file storage; with IndexedDB, in IndexedDB.
// Reading a piece that isn't there throws AppError('file.missing').
export const fileStore = {
  // Where content is saved from now on, encrypted with `key` (the data key). `moving`: content not copied yet to
  // its file is read from IndexedDB (see moveFiles).
  open: (key: CryptoKey, place: StoreKind, moving = false) => {
    opened = { key, place, moving };

    return send({ op: FileOp.Open, key, place, moving }).then(() => undefined);
  },
  // SHA-256 of each FILE_CHUNK piece, then of that list, in hex.
  fingerprint: (file: Blob) => send<string>({ op: FileOp.Fingerprint, file }),
  // Saves a file under `blob`; resolves with how many pieces it has.
  write: (blob: string, file: Blob) => send<number>({ op: FileOp.Write, blob, file }),
  // One whole FILE_CHUNK piece, in any order; `last`: none comes after it.
  writePiece: (blob: string, n: number, last: boolean, plain: Uint8Array<ArrayBuffer>) => send(
    { op: FileOp.WritePiece, blob, n, last, plain },
  ).then(() => undefined),
  read: (shape: FileShape, n: number) => send<Uint8Array<ArrayBuffer>>({ op: FileOp.Read, shape, n }),
  // How many whole pieces of a content are saved in `place`, from the first.
  have: (shape: FileShape, place: StoreKind) => send<number>({ op: FileOp.Have, shape, place }),
  // Whether all of a content is saved, wherever its pieces are. What moves meanwhile (see moveFiles) is looked for
  // first where it comes from: counted twice, never missed.
  whole: async (shape: FileShape) => {
    const left = opened?.moving ? await send<number>({ op: FileOp.Have, shape, place: StoreKind.IndexedDb }) : 0;

    return left + await send<number>({ op: FileOp.Have, shape, place: here() }) >= shape.count;
  },
  // Moves pieces from IndexedDB to the content's file (see moveFiles); resolves with how many were copied.
  copy: (shape: FileShape, first: number, count: number) => send<number>({ op: FileOp.Copy, shape, first, count }),
  // The contents that have something saved, where content is saved now or in `place`.
  owners: (place = here()) => send<string[]>({ op: FileOp.Owners, place }),
  remove: (blobs: string[], place = here()) => (blobs.length
    ? send({ op: FileOp.Remove, place, blobs }).then(() => undefined)
    : Promise.resolve()),
  // Forgets the key and stops the worker, which lets go of the files (a wipe, a lock).
  close: () => {
    opened = null;
    inPlace?.close();
    inPlace = null;
    stop();
  },
};
