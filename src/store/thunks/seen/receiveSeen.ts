import type { SeenSignal } from '../../../core/webrtc/types.ts';
import { peerSaw } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';

// They have seen our messages up to the one named (see SeenSignal), read first if it isn't loaded, for its time. Never
// answered: they tell us again whenever a connection opens.
export const receiveSeen = (key: string, signal: SeenSignal): AppThunk<Promise<void>> => async (dispatch) => {
  await dispatch(loadMessages(key, [signal.id]));
  dispatch(peerSaw({ key, id: signal.id }));
};
