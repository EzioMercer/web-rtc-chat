import { PROGRESS_MS } from '../../../core/backup/config.ts';

// Tells `report` how far it is at most every PROGRESS_MS.
export const progressReporter = (report: (done: number) => void) => {
  let last = 0;

  return (done: number) => {
    if (performance.now() - last >= PROGRESS_MS) {
      last = performance.now();
      report(done);
    }
  };
};
