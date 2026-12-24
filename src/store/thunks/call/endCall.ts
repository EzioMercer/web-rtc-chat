import { closeFloat } from '../../../core/floating/closeFloat.ts';
import { releaseMedia } from '../../../core/webrtc/releaseMedia.ts';
import { callEnded } from '../../call/callSlice.ts';
import { addNotice } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { CallStatus } from '../../call/types.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';

// Tears the call down on this side and notes `reason` in the conversation.
export const endCall = (reason: PlainKey): AppThunk => (dispatch, getState) => {
  const { status, key } = getState().call;

  if (status === CallStatus.Idle) {
    return;
  }

  closeFloat();
  releaseMedia(key);
  dispatch(callEnded());

  if (key) {
    dispatch(addNotice({ key, notice: { key: reason } }));
  }
};
