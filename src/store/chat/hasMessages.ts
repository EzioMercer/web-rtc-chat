import { type Chat, MessageKind } from '../../core/chat/types.ts';

// Whether a chat has anything in it to show, so it belongs in the chat list: a marker left by a message we deleted
// doesn't count. Markers are always loaded (they are on the waiting list), so a chat with unloaded messages has some.
export const hasMessages = ({ messages, gaps }: Chat) => gaps.length > 0
  || messages.some(message => message.kind !== MessageKind.Deleted);
