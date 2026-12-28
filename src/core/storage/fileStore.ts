import { AppError } from '../i18n/AppError.ts';
import { type FileAnswer, FileOp, type FileReply, type FileRequest, type FileShape } from './fileTypes.ts';
import type { StorePlace } from './StorePlace.ts';

type Waiting = { resolve: (answer: FileAnswer) => void; reject: (err: Error) => void };

let worker: Worker | null = null;
let opened: { key: CryptoKey; place: StorePlace } | null = null;
let next = 0;
const waiting = new Map<number, Waiting>();

const stop = (err = new Error('Saved files: stopped')) => {
  waiting.forEach(({ reject }) => reject(err));
  waiting.clear();
  worker?.terminate();
  worker = null;
};

const start = (): Worker => {
  if (worker) {
    return worker;
  }

  const started = new Worker(new URL('./fileWorker.ts', import.meta.url), { type: 'module' });

  started.onmessage = ({ data }: MessageEvent<FileReply>) => {
    const entry = waiting.get(data.id);

    waiting.delete(data.id);

    if ('error' in data) {
      entry?.reject(data.missing ? new AppError('file.missing') : new Error(data.error));
    } else {
      entry?.resolve(data.answer);
    }
  };
  // The next request starts it again.
  started.onerror = (event) => {
    event.preventDefault();
    stop(new Error(`Saved files: the worker could not start (${event.message || 'worker error'})`));
  };
  worker = started;

  if (opened) {
    next += 1;
    started.postMessage({ id: next, request: { op: FileOp.Open, ...opened } });
  }

  return started;
};

const send = async <T extends FileAnswer>(request: FileRequest): Promise<T> => {
  // A read still asked for after everything was deleted would make the database again, empty. A fingerprint needs none.
  if (!opened && request.op !== FileOp.Fingerprint) {
    throw new Error('Saved files: closed');
  }

  return new Promise((resolve, reject) => {
    const running = start();

    next += 1;
    waiting.set(next, { resolve: resolve as (answer: FileAnswer) => void, reject });
    running.postMessage({ id: next, request });
  });
};

// Files' saved content (see fileOps), in the file worker. Each content has a random id (its "blob") and is a file of
// its own in the browser's private file storage, or its pieces are in IndexedDB (see StorePlace). Reading a piece that
// isn't there throws AppError('file.missing').
export const fileStore = {
  // Where content is saved from now on, encrypted with `key` (the data key).
  open: (key: CryptoKey, place: StorePlace) => {
    // One started before, for a fingerprint, has to be told; one started now is (see start).
    const told = worker !== null;

    opened = { key, place };

    return told ? send({ op: FileOp.Open, key, place }).then(() => undefined) : Promise.resolve();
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
  // How many whole pieces of a content are saved.
  have: (shape: FileShape) => send<number>({ op: FileOp.Have, shape }),
  // The contents that have something saved.
  owners: () => send<string[]>({ op: FileOp.Owners }),
  remove: (blobs: string[]) => (blobs.length
    ? send({ op: FileOp.Remove, blobs }).then(() => undefined)
    : Promise.resolve()),
  // Forgets the key and stops the worker, which lets go of the files (a wipe, a lock).
  close: () => {
    opened = null;
    stop();
  },
};
