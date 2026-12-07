import type { Message } from '../chat/types.ts';
import type { MessageRow } from '../storage/engineTypes.ts';
import { sameStored } from './sameStored.ts';
import { toStored } from './toStored.ts';

export type MessageWrites = {
  upserts: MessageRow[];
  deletes: string[];
  // Every message's place after these writes.
  positions: Map<string, number>;
};

const row = (message: Message, pos: number): MessageRow => ({
  id: message.id,
  pos,
  at: Number.isFinite(message.at) ? Math.trunc(message.at) : 0,
  data: JSON.stringify(toStored(message)),
});

// The places of a run of `count` new messages between the places `low` and `high` (either may be missing: the run
// is at the start or the end), spread evenly so later ones fit in between too.
const spread = (low: number | undefined, high: number | undefined, count: number): number[] => Array.from(
  { length: count },
  (_, i) => {
    const k = i + 1;

    if (low === undefined) {
      return high === undefined ? k : high - (count + 1 - k);
    }

    return high === undefined ? low + k : low + ((high - low) * k) / (count + 1);
  },
);

// What to write so the saved chat matches `now`: a message is a row whose place (`pos`) sorts it. `before` is the
// chat as last written and `saved` its places. A message that saves the same as before (see sameStored) isn't written
// again; a message that left is deleted. A message keeps its place while
// it is still in order; a new or moved one gets a place between its neighbours', so nothing else is rewritten. Only
// when two places can't be told apart any more (very many put in at one spot) is every place renumbered.
export const planMessageWrites = (
  before: Message[],
  now: Message[],
  saved: Map<string, number>,
): MessageWrites => {
  const old = new Map(before.map(message => [message.id, message]));
  const ids = new Set<string>();
  const list = now.filter((message) => {
    if (ids.has(message.id)) {
      console.error('Two messages of a chat have the same id: the second one is not saved');

      return false;
    }

    ids.add(message.id);

    return true;
  });

  // Places that stay: each saved one that comes after the one kept before it.
  const places: (number | undefined)[] = [];
  let last = -Infinity;

  list.forEach((message, i) => {
    const pos = saved.get(message.id);

    if (pos !== undefined && pos > last) {
      places[i] = pos;
      last = pos;
    }
  });

  // The rest: each run of messages without a place, between the kept places around it.
  for (let start = 0; start < list.length;) {
    if (places[start] !== undefined) {
      start += 1;
      continue;
    }

    let end = start;

    while (end < list.length && places[end] === undefined) {
      end += 1;
    }

    spread(places[start - 1], places[end], end - start).forEach((pos, i) => {
      places[start + i] = pos;
    });
    start = end;
  }

  const ordered = places.every((pos, i) => pos !== undefined && Number.isFinite(pos)
    && (i === 0 || pos > (places[i - 1] as number)));
  const final = ordered ? places as number[] : list.map((_, i) => i);
  const upserts: MessageRow[] = [];

  list.forEach((message, i) => {
    if (saved.get(message.id) !== final[i] || !sameStored(old.get(message.id), message)) {
      upserts.push(row(message, final[i]));
    }
  });

  return {
    upserts,
    deletes: [...saved.keys()].filter(id => !ids.has(id)),
    positions: new Map(list.map((message, i) => [message.id, final[i]])),
  };
};
