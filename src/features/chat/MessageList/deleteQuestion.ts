import type { PlainKey } from '../../../core/i18n/types.ts';
import { type Message, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { now } from '../../../core/time/now.ts';

// What "Delete for me?" says: it goes from this device only, and our running live location stops too.
export const deleteQuestion = (message: Message): PlainKey => {
  const running = message.kind === MessageKind.Location && message.from === MessageAuthor.Me
    && message.liveUntil !== undefined && message.liveUntil > now();

  return running ? 'chat.delete.textLive' : 'chat.delete.text';
};
