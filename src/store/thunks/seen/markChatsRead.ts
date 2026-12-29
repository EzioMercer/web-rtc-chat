import { chatOf } from '../../../core/chat/chatOf.ts';
import { Permission } from '../../../core/privacy/types.ts';
import { chatsRead } from '../../chat/chatSlice.ts';
import { contactMay } from '../../privacy/contactMay.ts';
import type { AppThunk } from '../../store.ts';
import { tellSince } from './tellSince.ts';

// Marks these chats as read: their counts and dots go, and each contact is told we have seen their messages (unless
// that is off for them, see Permission.ReadMarks), as if they had been on screen.
export const markChatsRead = (keys: string[]): AppThunk => (dispatch, getState) => {
  const before = getState().chat;

  dispatch(chatsRead({ keys, tell: keys.filter(key => contactMay(getState(), key, Permission.ReadMarks)) }));
  keys.forEach(key => dispatch(tellSince(key, chatOf(before, key).telling)));
};
