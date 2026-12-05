import { data } from '../../../core/storage/data.ts';
import { filesMovingChanged } from '../../app/appSlice.ts';
import type { AppThunk } from '../../store.ts';

// The progress shown is renewed at most this often (as a fraction of the whole).
const PROGRESS_STEP = 0.01;

// After a move to SQLite (see moveSavedData), the files follow in the background while the app is used, with a small
// progress bar. A lock or a closed tab stops it; the next unlock goes on.
export const moveSavedFiles = (): AppThunk<Promise<void>> => async (dispatch) => {
  if (!data.filesMoving()) {
    return;
  }

  let shown = -1;

  try {
    await data.moveFiles((done, total) => {
      if (total > 0 && (shown < 0 || done - shown >= total * PROGRESS_STEP || done >= total)) {
        shown = done;
        dispatch(filesMovingChanged({ done, total }));
      }
    });
  } catch (err) {
    console.warn('Saved files go on moving at the next unlock', err);
  } finally {
    dispatch(filesMovingChanged(null));
  }
};
