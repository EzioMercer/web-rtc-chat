import { chatOf } from '../../../core/chat/chatOf.ts';
import { messagesSeen } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { tellSince } from './tellSince.ts';

// Message `id` of chat `key` has been on screen: it and every one before it are seen, and their contact is told which
// ones, unless that is off (see SettingsState.tellSeen).
export const seeMessages = (key: string, id: string): AppThunk => (dispatch, getState) => {
  const before = chatOf(getState().chat, key).telling;

  dispatch(messagesSeen({ key, id, tell: getState().settings.tellSeen }));
  dispatch(tellSince(key, before));
};
