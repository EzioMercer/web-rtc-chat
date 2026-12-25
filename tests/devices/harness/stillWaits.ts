import { MessageAuthor, MessageKind } from '../../../src/core/chat/types.ts';
import { waitingMessages } from '../../../src/store/chat/waitingMessages.ts';
import type { Side } from './createPair.ts';
import { chatOf } from '../../../src/core/chat/chatOf.ts';

// Whether `side` still has something of its chat to send, or to be confirmed. (A marker of theirs we deleted only
// waits for a copy that may still come, unless it was deleted for everyone.)
export const stillWaits = ({ state, chat }: Side): boolean => Boolean(
  waitingMessages(chatOf(state.chat, chat))
    .some(message => message.kind !== MessageKind.Deleted || message.from === MessageAuthor.Me || message.tell)
    || chatOf(state.chat, chat).telling.length
    || chatOf(state.chat, chat).pins.sending?.length
    || state.contacts.list.find(contact => contact.id === chat)?.clearChat,
);
