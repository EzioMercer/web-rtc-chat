import { TRIAL_SOUNDS, WORTH_IT } from './config.ts';

// How many workers write out together: begins with one, tries one more after every few sounds, and keeps it only when
// all together got faster by it (on a phone two may share its one fast core, and gain nothing). `at`: in ms, any clock.
export const tuneWorkers = (limit: number) => {
  // The fastest so far: how many workers, and the seconds of sound they wrote out in a second.
  let best = { count: 0, speed: 0 };
  let count = 1;
  let settled = false;
  // Of this number of workers: when it began, and what was written since.
  let trial = { since: null as number | null, sounds: 0, seconds: 0 };

  return {
    count: () => Math.min(count, limit),
    // The workers begin (again) after a pause: that isn't to be measured.
    began: (at: number) => {
      trial = { since: at, sounds: 0, seconds: 0 };
    },
    // A sound of so many seconds is written out.
    wrote: (seconds: number, at: number) => {
      const { since } = trial;

      if (settled || since === null) {
        return;
      }

      trial = { ...trial, sounds: trial.sounds + 1, seconds: trial.seconds + seconds };

      if (trial.sounds < TRIAL_SOUNDS * count) {
        return;
      }

      const speed = trial.seconds / Math.max(1, at - since);

      if (speed > best.speed * WORTH_IT) {
        best = { count, speed };
      } else {
        count = best.count;
        settled = true;
      }

      if (!settled && count < limit) {
        count += 1;
      } else {
        settled = true;
      }

      trial = { since: at, sounds: 0, seconds: 0 };
    },
  };
};
