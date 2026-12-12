import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import { kv } from '../storage/kv.ts';
import { askSource } from './askSource.ts';
import { clockListeners } from './clockListeners.ts';
import { clockState } from './clockState.ts';
import { CHECK_WAIT_MS, TIME_SOURCES } from './config.ts';
import { pickAnswer } from './pickAnswer.ts';
import type { TimeAnswer } from './types.ts';

let running: Promise<boolean> | null = null;

// Asks every source at once for the world's time, waits for their answers at most CHECK_WAIT_MS, and takes the one
// they agree on (see pickAnswer). From then on now() is the world's time, kept with the stopwatch; the difference to
// the device clock is saved for the next page load. Resolves with whether any source answered. One runs at a time.
export const checkTime = (): Promise<boolean> => {
  running ??= (async () => {
    const answers: TimeAnswer[] = [];
    const controller = new AbortController();
    const asks = TIME_SOURCES.map(source => askSource(source, controller.signal)
      .then((answer) => {
        if (answer) {
          answers.push(answer);
        }
      })
      .catch(() => undefined));
    let timer = 0;

    await Promise.race([
      Promise.all(asks),
      new Promise((resolve) => {
        timer = window.setTimeout(resolve, CHECK_WAIT_MS);
      }),
    ]);
    window.clearTimeout(timer);
    controller.abort();

    const difference = pickAnswer(answers);

    if (difference === null) {
      return false;
    }

    const tick = performance.now();
    const world = difference + tick;
    const device = Date.now();

    clockState.world = world;
    clockState.tick = tick;
    clockState.offset = world - device;
    clockState.drift = device - tick;
    clockState.everChecked = true;
    clockState.lastWorld = Math.max(clockState.lastWorld, world);
    kv.set(STORAGE_KEYS.clock, clockState.offset).catch((err: unknown) => console.warn('Clock not saved', err));
    clockListeners.forEach(listener => listener());

    return true;
  })().finally(() => {
    running = null;
  });

  return running;
};
