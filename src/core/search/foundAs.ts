import type { Message } from '../chat/types.ts';
import type { StoredMessage } from '../history/types.ts';
import { litIn } from './litIn.ts';
import { searchedText } from './searchedText.ts';
import { snippetOf } from './snippetOf.ts';
import type { Found } from './types.ts';

// How a search for `typed` shows a message of `chat` it found, of this group.
export const foundAs = (chat: string, message: Message | StoredMessage, typed: string, group: number): Found => {
  const text = searchedText(message);
  const { spans } = litIn(text, typed);

  return { group, chat, id: message.id, from: message.from, at: message.at, ...snippetOf(text, spans) };
};
