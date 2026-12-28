import type { Message } from '../chat/types.ts';
import { foundAs } from './foundAs.ts';
import { litIn } from './litIn.ts';
import { searchedText } from './searchedText.ts';
import type { Found } from './types.ts';

// How a search for `typed` shows a message of `chat`, or null when it doesn't find it.
export const foundIn = (chat: string, message: Message, typed: string): Found | null => {
  const text = searchedText(message);
  const { spans, all } = litIn(text, typed);

  return all ? foundAs(chat, message, text, spans) : null;
};
