import { type Message, MessageKind } from '../../core/chat/types.ts';

// Whether a chat has anything in it to show, so it belongs in the chat list: a marker left by a message we deleted
// doesn't count.
export const hasMessages = (messages: Message[] | undefined) => Boolean(
  messages?.some(message => message.kind !== MessageKind.Deleted),
);
