import { type Chat, type Message, MessageAuthor, MessageKind } from '../../core/chat/types.ts';

type Chats = Record<string, Pick<Chat, 'messages'>>;

// By chat, in its order.
export type Arrived = Map<string, Message[]>;

// What came at the end of each chat since `before`: the other side's messages and the app's notes, not ours. Older
// messages read from the saved data aren't at the end, and one deleted since makes none of the others new.
export const arrivedSince = (before: Chats, after: Chats): Arrived => {
  const arrived: Arrived = new Map();

  Object.entries(after).forEach(([key, { messages }]) => {
    const old = before[key]?.messages ?? [];

    if (messages === old || messages.at(-1)?.id === old.at(-1)?.id) {
      return;
    }

    const known = new Set(old.map(({ id }) => id));
    const fresh: Message[] = [];

    // From the end, up to the newest one that was there.
    for (let i = messages.length - 1; i >= 0 && !known.has(messages[i].id); i -= 1) {
      fresh.unshift(messages[i]);
    }

    const said = fresh.filter(message => (
      message.from !== MessageAuthor.Me && message.kind !== MessageKind.Deleted));

    if (said.length) {
      arrived.set(key, said);
    }
  });

  return arrived;
};
