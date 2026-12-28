import type { Message } from '../chat/types.ts';
import type { StoredMessage } from '../history/types.ts';
import { snippetOf } from './snippetOf.ts';
import type { Found, Span } from './types.ts';

// How a search shows a message of `chat` it found: `text` is what of it is searched (see searchedText), `spans` the
// words found there (see litIn).
export const foundAs = (chat: string, message: Message | StoredMessage, text: string, spans: Span[]): Found => (
  { chat, id: message.id, from: message.from, at: message.at, ...snippetOf(text, spans) }
);
