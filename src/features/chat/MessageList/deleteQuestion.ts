import { ChatReach } from '../../../store/contacts/ChatReach.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { type Message, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';

// What "Delete for me?" says: it goes from this device only, and our live location, if still running at `time` (when
// the question opened), stops too. In Notes there is no other copy of it.
export const deleteQuestion = (message: Message, time: number, chat: ChatReach): PlainKey => {
  if (chat === ChatReach.Here) {
    return 'notes.forGood';
  }

  const running = message.kind === MessageKind.Location && message.from === MessageAuthor.Me
    && message.liveUntil !== undefined && message.liveUntil > time;

  return running ? 'chat.delete.textLive' : 'chat.delete.text';
};
