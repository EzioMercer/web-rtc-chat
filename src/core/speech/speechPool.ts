import { MissingFile } from '../failure/MissingFile.ts';
import { LANGUAGE_FILE, VOICE_FILE, WORKER_REST_MS } from './config.ts';
import { createSpeechWorker, type SpeechWorker } from './createSpeechWorker.ts';
import { deviceFacts } from './deviceFacts.ts';
import { speechModels } from './speechModels.ts';
import { SpeechTurn } from './SpeechTurn.ts';
import { workerLimit } from './workerLimit.ts';

// `isOver`: the work under way should stop, as somebody waits for its worker.
type Work<T> = (worker: SpeechWorker, isOver: () => boolean) => Promise<T>;

type Slot = { worker: SpeechWorker; free: boolean; turn: SpeechTurn; over: boolean };

let slots: Slot[] = [];
// Asked for by the user, waiting for a worker.
const waiting: { turn: SpeechTurn; resolve: (slot: Slot) => void; reject: (err: unknown) => void }[] = [];
let timer = 0;

const rest = () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    slots.filter(({ free }) => free).forEach(({ worker }) => worker.end());
    slots = slots.filter(({ free }) => !free);
  }, WORKER_REST_MS);
};

const give = (slot: Slot, turn: SpeechTurn) => {
  Object.assign(slot, { free: false, turn, over: false });

  return slot;
};

// Fails with MissingFile when the engine itself couldn't start: that isn't about the sound.
const create = async (turn: SpeechTurn): Promise<Slot> => {
  const worker = createSpeechWorker();
  const slot = { worker, free: false, turn, over: false };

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

// Who waits longest, short work before long.
const takeNext = () => {
  const i = waiting.findIndex(({ turn }) => turn === SpeechTurn.Asked);

  return waiting.splice(Math.max(0, i), 1).at(0);
};

const letGo = (slot: Slot) => {
  const next = takeNext();

  if (next) {
    next.resolve(give(slot, next.turn));
  } else {
    slot.free = true;
    rest();
  }
};

const take = (turn: SpeechTurn): Promise<Slot> => {
  const free = slots.find(slot => slot.free);

  if (free) {
    return Promise.resolve(give(free, turn));
  }

  if (turn === SpeechTurn.ByItself || !slots.length) {
    return create(turn);
  }

  // Everything is being used. What nobody waits for gives way, and is done later. Nobody waits minutes for a film's end
  // to read one message either: it gets a worker of its own, or where there can't be more, the film's, which goes on
  // after it.
  const idle = slots.find(slot => slot.turn === SpeechTurn.ByItself && !slot.over);
  const film = turn === SpeechTurn.Asked
    ? slots.find(slot => slot.turn === SpeechTurn.Long && !slot.over)
    : undefined;

  if (!idle && film && slots.length < workerLimit(deviceFacts())) {
    return create(turn);
  }

  const other = idle ?? film;

  if (other) {
    other.over = true;
    void other.worker.stop().catch(() => undefined);
  }

  return new Promise((resolve, reject) => {
    waiting.push({ turn, resolve, reject });
  });
};

// The speech workers: each holds over 100 MB, so there are only as many as are used at once (the caller decides how
// many, see tuneWorkers), kept a moment for the next sound and then ended.
export const speechPool = {
  // Does `work` with a worker of its own.
  use: async <T>(turn: SpeechTurn, work: Work<T>): Promise<T> => {
    const slot = await take(turn);
    let result: T;

    try {
      result = await work(slot.worker, () => slot.over);
    } catch (err) {
      drop(slot);

      const next = takeNext();

      if (next) {
        create(next.turn).then(next.resolve, next.reject);
      }

      throw err;
    }

    letGo(slot);

    return result;
  },
  // Whether something the user asked for is being done.
  isAsked: () => slots.some(({ free, turn }) => !free && turn !== SpeechTurn.ByItself),
  // Stops what goes on by itself: a call began, say.
  stopIdleWork: () => slots.filter(({ free, turn }) => !free && turn === SpeechTurn.ByItself).forEach((slot) => {
    slot.over = true;
    void slot.worker.stop().catch(() => undefined);
  }),
};
