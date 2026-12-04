import { data } from '../../../core/storage/data.ts';
import { backupEnded, backupSized, backupStarted } from '../../backup/backupSlice.ts';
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

  const controller = new AbortController();
  const report = progressReporter(dispatch);
  let shown = false;

  backupRun.controller = controller;

  try {
    await data.move((done, total) => {
      if (!shown) {
        shown = true;
        dispatch(backupStarted({ title: 'storage.moving', note: 'storage.movingNote', total }));
      }

      dispatch(backupSized(total));
      report(done);
    }, controller.signal);
  } catch (err) {
    if (!controller.signal.aborted) {
      console.warn('The saved data could not move to SQLite yet', err);
    }
  } finally {
    backupRun.controller = null;

    if (shown) {
      dispatch(backupEnded());
    }
  }
};
