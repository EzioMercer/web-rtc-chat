import type { Message } from '../chat/types.ts';
import { historySaver } from './historySaver.ts';
import { readSavedChat } from './readSavedChat.ts';

// Every message of `chat`, in order, a page at a time (see readSavedChat), once what waits to be saved is written: for
// what needs a whole chat.
export const readChat = async (
  chat: string,
  loaded: Message[],
  onPage: (messages: Message[]) => void | Promise<void>,
) => {
  await historySaver.flush();
  await readSavedChat(chat, loaded, onPage);
};
