import { clockOff } from '../../../core/time/clockOff.ts';
import { saveLastWorld } from '../../../core/time/saveLastWorld.ts';
import { startClock } from '../../../core/time/startClock.ts';
import { clockChecked } from '../../app/appSlice.ts';
import { AppPhase } from '../../app/types.ts';
import type { AppThunk } from '../../store.ts';
import { timeChecked } from './timeChecked.ts';

// Starts the app's clock on page load (see startClock), without waiting for the first check: until it answers, the
// device clock with the last known difference stands in. The latest world time known is also saved whenever the
// page is hidden or left (it may not come back).
export const startTime = (): AppThunk => (dispatch, getState) => {
  void startClock(() => dispatch(timeChecked())).then(() => dispatch(clockChecked(clockOff())));

  const save = () => {
    if (getState().app.phase === AppPhase.Ready) {
      saveLastWorld().catch((err: unknown) => console.warn('Time not saved', err));
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      save();
    }
  });
  window.addEventListener('pagehide', save);
};
