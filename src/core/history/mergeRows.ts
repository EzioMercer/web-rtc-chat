import type { Message } from '../chat/types.ts';

// A message read from the saved data, with its place there.
export type PlacedMessage = { message: Message; pos: number };

// Saved messages read in a row (in the chat's order, nothing saved left out between them). `after`: the loaded message
// right before them in the saved chat; null when they start at its first message, undefined when that isn't known.
// `before`: the same for the loaded message right after them (null: they end at its last saved message).
export type Stretch = { rows: PlacedMessage[]; after?: string | null; before?: string | null };

export type Merged = {
  messages: Message[];
  gaps: string[];
  // The messages that joined (the rest were loaded already).
  added: PlacedMessage[];
};

// Puts a stretch of saved messages into a chat's loaded ones (`list`, `gaps`: see ChatState), each where its place
// sorts it. `known` has the place of every loaded message that is saved, and of one deleted here whose deletion
// isn't written yet: those are never added again, and what is loaded always wins over what was read. The stretch is
// whole, so the gaps inside it close; its first message starts a gap unless what comes before it is known.
export const mergeRows = (
  list: Message[],
  gaps: string[],
  known: ReadonlyMap<string, number>,
  { rows, after, before }: Stretch,
): Merged => {
  const loaded = new Set(list.map(message => message.id));
  const added = rows.filter(({ message }) => !loaded.has(message.id) && !known.has(message.id));
  const marks = new Set(gaps);
  // Each loaded message's place: a new one not saved yet sorts with the one before it (it is never next to a gap).
  const places: number[] = [];

  list.forEach((message, i) => {
    places.push(known.get(message.id) ?? places[i - 1] ?? -Infinity);
  });

  const messages: Message[] = [];
  const at: number[] = [];
  let next = 0;

  list.forEach((message, i) => {
    while (next < added.length && added[next].pos < places[i]) {
      messages.push(added[next].message);
      at.push(added[next].pos);
      next += 1;
    }

    messages.push(message);
    at.push(places[i]);
  });

  added.slice(next).forEach(({ message, pos }) => {
    messages.push(message);
    at.push(pos);
  });

  const placeOf = (id: string | null | undefined) => (typeof id === 'string' ? known.get(id) : undefined);

  const low = placeOf(after) ?? rows[0]?.pos;
  const high = placeOf(before) ?? rows[rows.length - 1]?.pos ?? low;
  const start = low ?? high;

  if (start !== undefined && high !== undefined) {
    messages.forEach((message, i) => {
      const inside = at[i] > start && at[i] <= high;
      const beforeIt = at[i] <= high && after === null;
      const afterIt = at[i] > high && before === null;

      if (inside || beforeIt || afterIt) {
        marks.delete(message.id);
      }
    });

    // The stretch's first message: more may be saved before it.
    const first = rows[0];

    if (after === undefined && first && added.includes(first)) {
      marks.add(first.message.id);
    }
  }

  return { messages, gaps: messages.filter(message => marks.has(message.id)).map(message => message.id), added };
};
