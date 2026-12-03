import { downloadWorld, worldSaved } from './downloadWorld.ts';

let progress: number | null = null;
let running: AbortController | null = null;
const listeners = new Set<() => void>();

const set = (next: number | null) => {
  progress = next;
  listeners.forEach(listener => listener());
};

// The world's first levels, downloaded once at the first look at the real map (see downloadWorld): one download at
// a time, which a later look (or coming back online) goes on with if it stopped.
export const mapWorld = {
  // How much is saved, from 0 to 1 (null: not known yet), and a way to hear when that changes.
  progress: () => progress,
  watch: (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
  start: () => {
    if (running || progress === 1) {
      return;
    }

    const stop = new AbortController();

    // A stopped download's last pieces don't count any more.
    const note = (done: number) => running === stop && set(done);

    running = stop;
    void worldSaved()
      .then((saved) => {
        note(saved);

        return saved < 1 ? downloadWorld(note, stop.signal) : undefined;
      })
      .catch(() => undefined)
      .finally(() => {
        if (running === stop) {
          running = null;
        }
      });
  },
  // Stops a download (the saved map was cleared): the next look starts again.
  stop: () => {
    running?.abort();
    running = null;
    set(null);
  },
};

window.addEventListener('online', () => {
  if (progress !== null && progress < 1) {
    mapWorld.start();
  }
});
