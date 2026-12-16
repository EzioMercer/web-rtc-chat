import type { PlainKey } from '../../../core/i18n/types.ts';
import { type Message, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';

// What "Delete for me?" says: it goes from this device only, and our live location, if still running at `time` (when
// the question opened), stops too.
export const deleteQuestion = (message: Message, time: number): PlainKey => {
  const running = message.kind === MessageKind.Location && message.from === MessageAuthor.Me
    && message.liveUntil !== undefined && message.liveUntil > time;

  return running ? 'chat.delete.textLive' : 'chat.delete.text';
};
