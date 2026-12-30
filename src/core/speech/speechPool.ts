import { MissingFile } from '../failure/MissingFile.ts';
import { LANGUAGE_FILE, VOICE_FILE, WORKER_REST_MS } from './config.ts';
import { createSpeechWorker, type SpeechWorker } from './createSpeechWorker.ts';
import { speechModels } from './speechModels.ts';

// `isOver`: the work under way should stop, as somebody waits for its worker.
type Work<T> = (worker: SpeechWorker, isOver: () => boolean) => Promise<T>;

type Slot = { worker: SpeechWorker; free: boolean; urgent: boolean; over: boolean };

let slots: Slot[] = [];
// Asked for by the user, waiting for a worker.
const waiting: { resolve: (slot: Slot) => void; reject: (err: unknown) => void }[] = [];
let timer = 0;

const rest = () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    slots.filter(({ free }) => free).forEach(({ worker }) => worker.end());
    slots = slots.filter(({ free }) => !free);
  }, WORKER_REST_MS);
};

const give = (slot: Slot, urgent: boolean) => {
  Object.assign(slot, { free: false, urgent, over: false });

  return slot;
};

// Fails with MissingFile when the engine itself couldn't start: that isn't about the sound.
const create = async (urgent: boolean): Promise<Slot> => {
  const worker = createSpeechWorker();
  const slot = { worker, free: false, urgent, over: false };

  slots.push(slot);

  try {
    await worker.start(await speechModels.read(VOICE_FILE), await speechModels.read(LANGUAGE_FILE));
  } catch (err) {
    drop(slot);
    throw new MissingFile(err);
  }

  return slot;
};

// A worker that failed isn't used again: what its engine holds may be broken.
const drop = (slot: Slot) => {
  slot.worker.end();
  slots = slots.filter(other => other !== slot);
};

const letGo = (slot: Slot) => {
  const next = waiting.shift();

  if (next) {
    next.resolve(give(slot, true));
  } else {
    slot.free = true;
    rest();
  }
};

const take = (urgent: boolean): Promise<Slot> => {
  const free = slots.find(slot => slot.free);

  if (free) {
    return Promise.resolve(give(free, urgent));
  }

  if (!urgent || !slots.length) {
    return create(urgent);
  }

  // Everything is being used. What nobody waits for gives way, and is done later.
  const other = slots.find(slot => !slot.urgent && !slot.over);

  if (other) {
    other.over = true;
    void other.worker.stop().catch(() => undefined);
  }

  return new Promise((resolve, reject) => {
    waiting.push({ resolve, reject });
  });
};

// The speech workers: each holds over 100 MB, so there are only as many as are used at once (the caller decides how
// many, see tuneWorkers), kept a moment for the next sound and then ended.
export const speechPool = {
  // Does `work` with a worker of its own. `urgent`: the user asked for it, so it takes the place of what goes on by
  // itself.
  use: async <T>(urgent: boolean, work: Work<T>): Promise<T> => {
    const slot = await take(urgent);
    let result: T;

    try {
      result = await work(slot.worker, () => slot.over);
    } catch (err) {
      drop(slot);

      const next = waiting.shift();

      if (next) {
        create(true).then(next.resolve, next.reject);
      }

      throw err;
    }

    letGo(slot);

    return result;
  },
  // Whether something the user asked for is being done.
  isAsked: () => slots.some(({ free, urgent }) => !free && urgent),
  // Stops what goes on by itself: a call began, say.
  stopIdleWork: () => slots.filter(({ free, urgent }) => !free && !urgent).forEach((slot) => {
    slot.over = true;
    void slot.worker.stop().catch(() => undefined);
  }),
};
