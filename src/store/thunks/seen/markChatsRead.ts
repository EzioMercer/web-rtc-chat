import { chatsRead } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { tellSince } from './tellSince.ts';
import { chatOf } from '../../../core/chat/chatOf.ts';

// Marks these chats as read: their counts and dots go, and each contact is told we have seen their messages (unless
// that is off, see SettingsState.tellSeen), as if they had been on screen.
export const markChatsRead = (keys: string[]): AppThunk => (dispatch, getState) => {
  const before = getState().chat;

  dispatch(chatsRead({ keys, tell: getState().settings.tellSeen }));
  keys.forEach(key => dispatch(tellSince(key, chatOf(before, key).telling)));
};
