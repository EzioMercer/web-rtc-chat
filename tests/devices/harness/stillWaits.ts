import { MessageAuthor, MessageKind } from '../../../src/core/chat/types.ts';
import { waitingMessages } from '../../../src/store/chat/waitingMessages.ts';
import type { Side } from './createPair.ts';

// Whether `side` still has something of its chat to send, or to be confirmed. (A marker of theirs we deleted only
// waits for a copy that may still come.)
export const stillWaits = ({ state, chat }: Side): boolean => Boolean(
  waitingMessages(state.chat, chat)
    .some(message => message.kind !== MessageKind.Deleted || message.from === MessageAuthor.Me)
    || state.chat.telling[chat]?.length
    || state.chat.pins[chat]?.sending?.length
    || state.contacts.list.find(contact => contact.id === chat)?.clearChat,
);
