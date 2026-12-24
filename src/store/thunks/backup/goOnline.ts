import { pausedChanged } from '../../app/appSlice.ts';
import type { AppThunk } from '../../store.ts';
import { connectWaiting } from '../chat/connectWaiting.ts';
import { refreshMailboxes } from '../signal/refreshMailboxes.ts';

// Back online after a backup: listens on relays again and connects to the open chat's contact and everyone something
// waits for. Messages written to or by us meanwhile go out as connections come back (see sendPending).
export const goOnline = (): AppThunk<Promise<void>> => async (dispatch) => {
  dispatch(pausedChanged(false));
  await dispatch(refreshMailboxes());
  dispatch(connectWaiting(0));
};
