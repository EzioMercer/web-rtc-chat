import { HELD_RETRY_MS, HELD_TRIES } from './config.ts';

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Opens or deletes files in the browser's private file storage, tried a few times: a worker that was just stopped, or
// a tab just closed, may hold them a moment longer (each browser has its own error for that).
export const whileHeld = async <T>(job: () => Promise<T>): Promise<T> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await job();
    } catch (err) {
      if (attempt >= HELD_TRIES) {
        throw err;
      }

      await wait(HELD_RETRY_MS);
    }
  }
};
