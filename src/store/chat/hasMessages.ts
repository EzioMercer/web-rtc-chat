import { type ChatState, MessageKind } from '../../core/chat/types.ts';

// Whether chat `key` has anything in it to show, so it belongs in the chat list: a marker left by a message we
// deleted doesn't count. Markers are always loaded (they are on the waiting list), so a chat with unloaded messages
// has some.
export const hasMessages = (chat: ChatState, key: string) => Boolean(chat.gaps[key]?.length)
  || Boolean(chat.conversations[key]?.some(message => message.kind !== MessageKind.Deleted));
