import { ControlType, type PinSignal } from '../../../core/webrtc/types.ts';
import { peerPinned } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';

// They pinned or unpinned a message for everyone (see PinSignal): only our shared pins change, read first if it isn't
// loaded (one we don't have isn't pinned, see peerPinned).
export const receivePin = (key: string, signal: PinSignal): AppThunk<Promise<void>> => async (dispatch) => {
  const on = signal.t === ControlType.Pin;

  if (on) {
    await dispatch(loadMessages(key, [signal.id]));
  }

  dispatch(peerPinned({ key, id: signal.id, on }));
};
