import type { PlainKey } from '../../../core/i18n/types.ts';
import { type Message, MessageAuthor, MessageKind } from '../../../store/chat/types.ts';

// What "Delete for me?" says: it goes from this device only, and our running live location stops too.
export const deleteQuestion = (message: Message): PlainKey => {
  const running = message.kind === MessageKind.Location && message.from === MessageAuthor.Me
    && message.liveUntil !== undefined && message.liveUntil > Date.now();

  return running ? 'chat.delete.textLive' : 'chat.delete.text';
};
