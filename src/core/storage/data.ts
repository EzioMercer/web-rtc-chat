import type { Change, Engine, ValueName } from './engineTypes.ts';
import { createIdbEngine } from './idbEngine.ts';
import { wipeIdb } from './wipeIdb.ts';

type State = {
  // The data key it was opened with, and the opening (every use waits for it).
  key: CryptoKey | null;
  opening: Promise<Engine> | null;
  engine: Engine | null;
};

const state: State = { key: null, opening: null, engine: null };
// Counts openings and closings: an opening that finishes after another began (or a close) lets its engine go.
let generation = 0;
let queue: Promise<unknown> = Promise.resolve();

const engine = (): Engine => {
  if (!state.engine) {
    throw new Error('The saved data is not open');
  }

  return state.engine;
};

// Writes run one after another, in the order they were asked for (each first encrypts what it writes, which takes
// a different time for each).
const enqueue = <T>(job: (engine: Engine) => Promise<T>): Promise<T> => {
  const next = queue.then(() => job(engine()));

  queue = next.catch(() => undefined);

  return next;
};

const close = () => {
  generation += 1;
  state.engine?.close();
  state.engine = null;
  state.opening = null;
  state.key = null;
};

// Everything saved after unlock (see engineTypes): opened once per data key, read with fixed reads, written with
// lists of changes, each all or nothing. A temporary identity never opens it.
export const data = {
  // Opens the saved data with the data key. `fresh`: what was saved before (another identity's) is deleted first.
  open: (key: CryptoKey, fresh = false): Promise<void> => {
    if (state.key === key && state.opening && !fresh) {
      return state.opening.then(() => undefined);
    }

    close();

    const mine = generation;

    const run = async (): Promise<Engine> => {
      await queue;

      if (fresh) {
        await wipeIdb();
      }

      const opened = await createIdbEngine(key);

      // Closed meanwhile, or opened again.
      if (generation !== mine) {
        opened.close();
        throw new Error('The saved data was closed');
      }

      state.engine = opened;

      return opened;
    };

    const opening = run();

    state.key = key;
    state.opening = opening;
    opening.catch(() => {
      if (state.opening === opening) {
        close();
      }
    });

    return opening.then(() => undefined);
  },
  isOpen: () => state.engine !== null,
  value: (name: ValueName) => engine().value(name),
  chats: () => engine().chats(),
  messages: (chat: string) => engine().messages(chat),
  attachments: () => engine().attachments(),
  blobs: () => engine().blobs(),
  pieceOwners: () => engine().pieceOwners(),
  piece: (blob: string, n: number) => engine().piece(blob, n),
  mapPieceIds: () => engine().mapPieceIds(),
  mapPiece: (id: string) => engine().mapPiece(id),
  write: (changes: Change[]) => enqueue(opened => opened.write(changes)),
  putPieces: (blob: string, first: number, pieces: Uint8Array<ArrayBuffer>[]) => enqueue(
    opened => opened.putPieces(blob, first, pieces),
  ),
  deletePieces: (blobs: string[]) => enqueue(opened => opened.deletePieces(blobs)),
  // Lets go of it (a failed restore's new identity, or going temporary).
  close,
  // Deletes everything saved after unlock. If that fails what is left stays encrypted with a key that is gone with
  // the rest; the next identity deletes it first (see open).
  wipe: async () => {
    close();
    await queue;
    await wipeIdb();
  },
};
