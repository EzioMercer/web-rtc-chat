import { committed } from './committed.ts';
import { IDB_BLOCK, IDB_BLOCKS_PER_READ, IDB_DATA_NAME } from './config.ts';
import { openIdb } from './openIdb.ts';

const BLOCKS = 'blocks';

type Block = Uint8Array<ArrayBuffer>;

// SQLite's database file where the browser gives no file storage (see StorePlace.IndexedDb). SQLite reads and writes
// without waiting and IndexedDB can't, so the whole file is in memory, in blocks, and `save` writes those that changed
// to IndexedDB, all or none, after each of SQLite's transactions. The file is encrypted by the layer above it (see
// installIdbVfs), so the blocks are too.
export const openIdbFile = async () => {
  const db = await openIdb(IDB_DATA_NAME, BLOCKS, () => undefined);
  // A block SQLite never wrote isn't there: it reads as zeros.
  const blocks: (Block | undefined)[] = [];
  let size = 0;
  // What the blocks written since the last save were before, and the size then.
  const before = new Map<number, Block | undefined>();
  let sizeBefore = 0;

  const load = async () => {
    let more = true;

    for (let first = 0; more; first = blocks.length) {
      const store = db.transaction(BLOCKS, 'readonly').objectStore(BLOCKS);
      const range = IDBKeyRange.lowerBound(first);
      const names = store.getAllKeys(range, IDB_BLOCKS_PER_READ);
      const found = store.getAll(range, IDB_BLOCKS_PER_READ);

      await new Promise<void>((resolve, reject) => {
        found.onsuccess = () => resolve();
        found.onerror = () => reject(found.error);
      });
      names.result.forEach((n, i) => {
        blocks[Number(n)] = found.result[i] as Block;
      });
      more = found.result.length === IDB_BLOCKS_PER_READ;
    }

    size = blocks.length * IDB_BLOCK;
    sizeBefore = size;
  };

  // The blocks from byte `at` on that hold `length` bytes: each one's number, where in it to start, and how many of
  // its bytes.
  const spans = (at: number, length: number) => {
    const list: { n: number; from: number; bytes: number; done: number }[] = [];

    for (let done = 0; done < length;) {
      const n = Math.floor((at + done) / IDB_BLOCK);
      const from = (at + done) % IDB_BLOCK;
      const bytes = Math.min(IDB_BLOCK - from, length - done);

      list.push({ n, from, bytes, done });
      done += bytes;
    }

    return list;
  };

  const undo = () => {
    before.forEach((block, n) => {
      blocks[n] = block;
    });
    before.clear();
    size = sizeBefore;
    blocks.length = Math.ceil(size / IDB_BLOCK);
  };

  await load();

  return {
    size: () => size,
    // Fills `into` with the file's bytes from `at` on, and with zeros after its end; resolves with how many it had.
    read: (into: Uint8Array, at: number): number => {
      spans(at, into.length).forEach(({ n, from, bytes, done }) => {
        const block = blocks[n];

        if (block) {
          into.set(block.subarray(from, from + bytes), done);
        } else {
          into.fill(0, done, done + bytes);
        }
      });

      return Math.max(0, Math.min(into.length, size - at));
    },
    write: (what: Uint8Array, at: number) => {
      spans(at, what.length).forEach(({ n, from, bytes, done }) => {
        if (!before.has(n)) {
          before.set(n, blocks[n]);
          blocks[n] = blocks[n]?.slice() ?? new Uint8Array(IDB_BLOCK);
        }

        blocks[n]?.set(what.subarray(done, done + bytes), from);
      });
      size = Math.max(size, at + what.length);
    },
    truncate: (to: number) => {
      for (let n = Math.ceil(to / IDB_BLOCK); n < blocks.length; n += 1) {
        if (!before.has(n)) {
          before.set(n, blocks[n]);
        }
      }

      size = to;
      blocks.length = Math.ceil(to / IDB_BLOCK);
    },
    // Writes what changed since the last save. What can't be saved (a full device) is undone in memory too, so both
    // stay as they were before SQLite's last transaction; SQLite sees that the file changed and reads it again.
    save: async () => {
      if (!before.size) {
        return;
      }

      try {
        const tx = db.transaction(BLOCKS, 'readwrite');
        const store = tx.objectStore(BLOCKS);

        before.forEach((_, n) => {
          const block = blocks[n];

          if (block) {
            store.put(block, n);
          } else {
            store.delete(n);
          }
        });
        await committed(tx);
      } catch (err) {
        undo();
        throw err;
      }

      before.clear();
      sizeBefore = size;
    },
    undo,
    close: () => db.close(),
  };
};

export type IdbFile = Awaited<ReturnType<typeof openIdbFile>>;
