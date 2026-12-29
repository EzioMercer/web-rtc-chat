import { chatOf } from '../../../core/chat/chatOf.ts';
import { Permission } from '../../../core/privacy/types.ts';
import { messagesSeen } from '../../chat/chatSlice.ts';
import { contactMay } from '../../privacy/contactMay.ts';
import type { AppThunk } from '../../store.ts';
import { tellSince } from './tellSince.ts';

// Message `id` of chat `key` has been on screen: it and every one before it are seen, and their contact is told which
// ones, unless that is off for them (see Permission.ReadMarks).
export const seeMessages = (key: string, id: string): AppThunk => (dispatch, getState) => {
  const before = chatOf(getState().chat, key).telling;

  dispatch(messagesSeen({ key, id, tell: contactMay(getState(), key, Permission.ReadMarks) }));
  dispatch(tellSince(key, before));
};
