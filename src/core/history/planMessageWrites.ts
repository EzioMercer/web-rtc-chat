import type { Message } from '../chat/types.ts';
import type { MessageRow } from '../storage/engineTypes.ts';
import { sameStored } from './sameStored.ts';
import { toStored } from './toStored.ts';

export type MessageWrites = {
  upserts: MessageRow[];
  deletes: string[];
  // Every loaded message's place after these writes.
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

const increasing = (places: (number | undefined)[]): places is number[] => places.every(
  (pos, i) => pos !== undefined && Number.isFinite(pos) && (i === 0 || pos > (places[i - 1] as number)),
);

// What to write so the saved chat matches `now`, its loaded messages (see ChatState.gaps): a message is a row whose
// place (`pos`) sorts it. `before` holds each loaded message as it was last written or read, and `saved` its place. A
// message that saves the same as before (see sameStored) isn't written again; one that was loaded and left is deleted;
// messages that were never loaded are never touched. A message keeps its place while it is still in order; a new or
// moved one gets a place between its neighbours', so nothing else is rewritten. A new one is never put next to an
// unloaded stretch (see insertByTime), so its neighbours are next to each other in the saved chat too. Null when two
// places can't be told apart any more (very many put in at one spot): the chat's places are renumbered first.
export const planMessageWrites = (
  before: ReadonlyMap<string, Message>,
  now: Message[],
  saved: Map<string, number>,
): MessageWrites | null => {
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

  if (!increasing(places)) {
    return null;
  }

  const ordered = places;

  const upserts: MessageRow[] = [];

  list.forEach((message, i) => {
    if (saved.get(message.id) !== ordered[i] || !sameStored(before.get(message.id), message)) {
      upserts.push(row(message, ordered[i]));
    }
  });

  return {
    upserts,
    deletes: [...saved.keys()].filter(id => !ids.has(id)),
    positions: new Map(list.map((message, i) => [message.id, ordered[i]])),
  };
};
