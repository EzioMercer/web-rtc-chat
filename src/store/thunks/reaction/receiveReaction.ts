import type { ReactSignal } from '../../../core/webrtc/types.ts';
import { peerReacted } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';

// Their reaction to a message (see ReactSignal): only theirs changes, the message read first if it isn't loaded (one
// we don't have gets none, see peerReacted).
export const receiveReaction = (key: string, signal: ReactSignal): AppThunk<Promise<void>> => async (dispatch) => {
  await dispatch(loadMessages(key, [signal.id]));
  dispatch(peerReacted({ key, id: signal.id, emoji: signal.e }));
};
