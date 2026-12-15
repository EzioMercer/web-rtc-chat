import { type Message, MessageKind } from './types.ts';

// When the newest message of a chat joined it, for the chat list's order: a marker left by a deleted message doesn't
// count, unless only markers are loaded (then the newest of them). The newest stretch of a chat always reaches its
// end (see ChatState.gaps), so its newest message is always loaded. null: nothing in it.
export const newestAt = (messages: Message[] | undefined) => {
  if (!messages?.length) {
    return null;
  }

  const shown = messages.findLast(message => message.kind !== MessageKind.Deleted);

  return (shown ?? messages[messages.length - 1]).at;
};
