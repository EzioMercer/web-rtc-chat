import { clockOff } from '../../../core/time/clockOff.ts';
import { saveLastWorld } from '../../../core/time/saveLastWorld.ts';
import { clockChecked } from '../../app/appSlice.ts';
import { AppPhase } from '../../app/types.ts';
import type { AppThunk } from '../../store.ts';
import { refreshOnNewDay } from '../signal/refreshOnNewDay.ts';
import { settleTimes } from './settleTimes.ts';

// After a check that gave the world's time (see startTime): messages stamped while it wasn't known take theirs, the
// bar about the device clock follows it, the mailboxes move to the world's day if the device's was another, and the
// time is saved for the next page load.
export const timeChecked = (): AppThunk => (dispatch, getState) => {
  if (getState().app.phase === AppPhase.Ready) {
    dispatch(settleTimes());
  }

  dispatch(clockChecked(clockOff()));

  if (getState().app.phase !== AppPhase.Ready) {
    return;
  }

  dispatch(refreshOnNewDay());
  saveLastWorld().catch((err: unknown) => console.warn('Time not saved', err));
};
