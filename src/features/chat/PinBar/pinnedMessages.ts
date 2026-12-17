import { type Message, MessageKind, type Pins } from '../../../core/chat/types.ts';

// A chat's pinned messages (see Pins), ours alone and the shared ones together, each once, newest first: the chat's
// order, as every pinned message is loaded.
export const pinnedMessages = (messages: Message[], pins: Pins | undefined): Message[] => {
  const ids = new Set([...pins?.mine ?? [], ...pins?.shared ?? []]);

  return ids.size
    ? messages.filter(message => ids.has(message.id) && message.kind !== MessageKind.Deleted).reverse()
    : [];
};
