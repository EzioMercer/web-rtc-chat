import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fileStore } from '../../src/core/storage/fileStore.ts';
import { type FileMessage, FileOp, type FileReply } from '../../src/core/storage/fileTypes.ts';
import { StorePlace } from '../../src/core/storage/StorePlace.ts';

// What the workers started were asked, one list for each.
let started: FileOp[][] = [];

// A file worker that answers everything with the kind of request it was, or can't start.
const stubWorker = (starts = true) => vi.stubGlobal('Worker', class {
  onmessage: ((event: { data: FileReply }) => void) | null = null;
  onerror: ((event: object) => void) | null = null;
  private asked: FileOp[] = [];

  constructor() {
    started.push(this.asked);
  }

  postMessage({ id, request }: FileMessage) {
    this.asked.push(request.op);
    queueMicrotask(() => (starts
      ? this.onmessage?.({ data: { id, answer: `did ${FileOp[request.op]}` } })
      : this.onerror?.({ preventDefault: () => undefined, message: 'not downloaded' })));
  }

  terminate() {
    this.onmessage = null;
  }
});

const key = {} as CryptoKey;

beforeEach(() => {
  started = [];
  stubWorker();
});

afterEach(() => {
  fileStore.close();
  vi.unstubAllGlobals();
});

describe('the files\' storage, closed (everything was just deleted)', () => {
  it('is not opened again by what still asks for a file', async () => {
    await expect(fileStore.read({ blob: 'b', size: 1, count: 1 }, 0)).rejects.toThrow('closed');
    await expect(fileStore.writePiece('b', 0, true, new Uint8Array())).rejects.toThrow('closed');
    await expect(fileStore.owners()).rejects.toThrow('closed');
    expect(started).toEqual([]);
  });

  it('still works out a fingerprint, which needs no storage (a temporary identity)', async () => {
    await expect(fileStore.fingerprint(new Blob(['a']))).resolves.toBe('did Fingerprint');
    expect(started).toEqual([[FileOp.Fingerprint]]);
  });
});

describe('the file worker', () => {
  it('starts when first needed, and is told where the files are before anything else', async () => {
    await fileStore.open(key, StorePlace.Files);
    expect(started).toEqual([]);

    await fileStore.owners();
    await fileStore.owners();
    expect(started).toEqual([[FileOp.Open, FileOp.Owners, FileOp.Owners]]);
  });

  it('one that runs already is told where they are', async () => {
    await fileStore.fingerprint(new Blob(['a']));
    await fileStore.open(key, StorePlace.IndexedDb);
    await fileStore.owners();
    expect(started).toEqual([[FileOp.Fingerprint, FileOp.Open, FileOp.Owners]]);
  });

  it('that couldn\'t start is started again by the next request', async () => {
    stubWorker(false);
    await fileStore.open(key, StorePlace.Files);
    await expect(fileStore.owners()).rejects.toThrow('could not start');

    stubWorker();
    await expect(fileStore.owners()).resolves.toBe('did Owners');
    expect(started.at(-1)).toEqual([FileOp.Open, FileOp.Owners]);
  });
});
