import { messagesSeen } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { tellSeen } from './tellSeen.ts';

// Message `id` of chat `key` has been on screen: it and every one before it are seen, and they are told if that is
// further than before.
export const seeMessages = (key: string, id: string): AppThunk => (dispatch, getState) => {
  const before = getState().chat.seen[key]?.mine;

  dispatch(messagesSeen({ key, id }));

  if (getState().chat.seen[key]?.mine !== before) {
    dispatch(tellSeen(key));
  }
};
