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
// Requests other than the background copy's still running, and who waits for there to be none (see idle).
let busy = 0;
let onIdle: (() => void)[] = [];
// Counts stops: a request from before one is no longer counted.
let epoch = 0;

const settled = (from: number) => {
  if (from !== epoch) {
    return;
  }

  busy -= 1;

  if (busy === 0) {
    const ready = onIdle;

    onIdle = [];
    ready.forEach(resolve => resolve());
  }
};

const missing = () => new AppError('file.missing');

const here = () => opened?.place ?? StoreKind.IndexedDb;

const stop = (err = new Error('Saved files: stopped')) => {
  waiting.forEach(({ reject }) => reject(err));
  waiting.clear();
  epoch += 1;
  busy = 0;
  onIdle.splice(0).forEach(resolve => resolve());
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
        return await ops.writePiece(request.shape, request.n, request.plain);
      case FileOp.Read:
        return await ops.read(request.shape, request.n);
      case FileOp.Have:
        return await ops.have(request.shape, request.place);
      case FileOp.Copy:
        return await ops.copy(request.shape, request.n);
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

// A request of the app's: the background copy waits for it (see idle).
const ask = <T extends FileAnswer>(request: FileRequest): Promise<T> => {
  const from = epoch;

  busy += 1;

  const answer = send<T>(request);

  void answer.then(() => settled(from), () => settled(from));

  return answer;
};

// Files' saved content (see fileOps), in the file worker. Each content has a random id (its "blob") and is saved in
// one place: with SQLite, a file of its own in the browser's private file storage; with IndexedDB, in IndexedDB.
// Reading a piece that isn't there throws AppError('file.missing').
export const fileStore = {
  // Where content is saved from now on, encrypted with `key` (the data key). `moving`: content not copied yet to
  // its file is read from IndexedDB (see moveFiles).
  open: (key: CryptoKey, place: StoreKind, moving = false) => {
    opened = { key, place, moving };

    return ask({ op: FileOp.Open, key, place, moving }).then(() => undefined);
  },
  // SHA-256 of each FILE_CHUNK piece, then of that list, in hex.
  fingerprint: (file: Blob) => ask<string>({ op: FileOp.Fingerprint, file }),
  // Saves a file under `blob`; resolves with how many pieces it has.
  write: (blob: string, file: Blob) => ask<number>({ op: FileOp.Write, blob, file }),
  writePiece: (shape: FileShape, n: number, plain: Uint8Array<ArrayBuffer>) => ask(
    { op: FileOp.WritePiece, shape, n, plain },
  ).then(() => undefined),
  read: (shape: FileShape, n: number) => ask<Uint8Array<ArrayBuffer>>({ op: FileOp.Read, shape, n }),
  // The background copy's own requests (see moveFiles): they don't make it wait.
  have: (shape: FileShape, place: StoreKind) => send<number>({ op: FileOp.Have, shape, place }),
  copy: (shape: FileShape, n: number) => send<number>({ op: FileOp.Copy, shape, n }),
  // Resolves once no other request is running: new files are saved (and shown) before older ones are copied.
  idle: (): Promise<void> => (busy === 0
    ? Promise.resolve()
    : new Promise((resolve) => {
        onIdle.push(resolve);
      })),
  // The contents that have something saved, where content is saved now or in `place`.
  owners: (place = here()) => ask<string[]>({ op: FileOp.Owners, place }),
  remove: (blobs: string[], place = here()) => (blobs.length
    ? ask({ op: FileOp.Remove, place, blobs }).then(() => undefined)
    : Promise.resolve()),
  // Forgets the key and stops the worker, which lets go of the files (a wipe, a lock).
  close: () => {
    opened = null;
    inPlace?.close();
    inPlace = null;
    stop();
  },
};
