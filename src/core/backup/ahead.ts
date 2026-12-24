// Runs jobs a few at a time and gives their results in the order they were started: the next pieces are prepared while
// one is written or saved, and never more than `count` are in memory. `start` starts the next job; null: none is left.
export const ahead = <T>(count: number, start: () => Promise<T> | null) => {
  const running: Promise<T>[] = [];
  let left = true;

  return {
    // The next result, or null after the last one.
    next: async (): Promise<T | null> => {
      while (left && running.length < count) {
        const job = start();

        if (job) {
          // One that fails is told when its turn comes, not before.
          job.catch(() => undefined);
          running.push(job);
        } else {
          left = false;
        }
      }

      const first = running.shift();

      return first === undefined ? null : first;
    },
  };
};
