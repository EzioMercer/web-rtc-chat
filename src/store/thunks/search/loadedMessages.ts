import type { ChatMessage } from '../../../core/search/types.ts';
import type { AppThunk } from '../../store.ts';

// The loaded messages of these chats together, the newest first.
export const loadedMessages = (chats: string[]): AppThunk<ChatMessage[]> => (_, getState) => chats
  .flatMap(chat => (getState().chat[chat]?.messages ?? []).map(message => ({ chat, message })))
  .reverse()
  .sort((a, b) => b.message.at - a.message.at);
