import type { SeenSignal } from '../../../core/webrtc/types.ts';
import { peerSaw } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';

// They have seen these messages of ours (see SeenSignal), read first if they aren't loaded.
export const receiveSeen = (key: string, { ids }: SeenSignal): AppThunk<Promise<void>> => async (dispatch) => {
  await dispatch(loadMessages(key, ids));
  dispatch(peerSaw({ key, ids }));
};
