import { data } from '../../../core/storage/data.ts';
import { coverEnded, coverProgress, coverSized, coverStarted } from '../../backup/backupSlice.ts';
import type { AppThunk } from '../../store.ts';
import { backupRun } from '../backup/backupRun.ts';
import { progressReporter } from '../backup/progressReporter.ts';

// At unlock: the saved data moves from IndexedDB to SQLite when SQLite can run here now (WebAssembly back on, its
// file downloaded), behind the progress screen, which shows once SQLite has started. Cancel, a failure or a closed
// tab leave the data in IndexedDB; the next unlock goes on from where it stopped.
export const moveSavedData = (): AppThunk<Promise<void>> => async (dispatch) => {
  if (!data.movable()) {
    return;
  }

  const signal = backupRun.begin();
  const report = progressReporter(done => dispatch(coverProgress(done)));
  let shown = false;

  try {
    await data.move((done, total) => {
      if (!shown) {
        shown = true;
        dispatch(coverStarted({ title: 'storage.moving', note: 'storage.movingNote', total }));
      }

      dispatch(coverSized(total));
      report(done);
    }, signal);
  } catch (err) {
    if (!signal.aborted) {
      console.warn('The saved data could not move to SQLite yet', err);
    }
  } finally {
    backupRun.end();

    if (shown) {
      dispatch(coverEnded());
    }
  }
};
