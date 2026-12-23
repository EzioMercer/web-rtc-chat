import { chatsRead } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { tellSeen } from './tellSeen.ts';

// Marks these chats as read: their counts and dots go, and each contact is told we have seen their messages, as if
// they had been on screen.
export const markChatsRead = (keys: string[]): AppThunk => (dispatch, getState) => {
  const before = getState().chat.seen;

  dispatch(chatsRead(keys));

  const { seen } = getState().chat;

  keys.filter(key => seen[key]?.mine !== before[key]?.mine).forEach(key => dispatch(tellSeen(key)));
};
