import { closeFloat } from '../../../core/floating/closeFloat.ts';
import { openFloat } from '../../../core/floating/openFloat.ts';
import { floatingChanged } from '../../call/callSlice.ts';
import { CallStatus } from '../../call/types.ts';
import { addNotice } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';

// Puts the call into a window over all other programs, so it is seen with the browser minimized. `byItself`: the
// browser asked for it (see useAutoFloat), so nobody waits for it, and nothing is said when it can't be had.
export const openFloating = (byItself = false): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const { key, status, floating } = getState().call;

  if (!key || status !== CallStatus.Active || floating) {
    return;
  }

  try {
    await openFloat(() => dispatch(floatingChanged(false)));
  } catch {
    if (!byItself) {
      dispatch(addNotice({ key, notice: { key: 'notice.floatFailed' } }));
    }

    return;
  }

  // The call ended while it opened.
  if (getState().call.key !== key || getState().call.status !== CallStatus.Active) {
    closeFloat();

    return;
  }

  dispatch(floatingChanged(true));
};
