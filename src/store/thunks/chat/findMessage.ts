import { chatOf } from '../../../core/chat/chatOf.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import type { Message } from '../../../core/chat/types.ts';
import type { AppThunk } from '../../store.ts';

// Conversation `key`'s message with this id, if it has one (a marker of a deleted one counts).
export const findMessage = (key: string, id: string): AppThunk<Message | undefined> => (_dispatch, getState) => (
  messageById(chatOf(getState().chat, key).messages, id)
);
