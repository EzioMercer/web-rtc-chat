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

// What to write so the saved chat matches `now`, its loaded messages (see ChatState.gaps): a message is a row whose
// place (`pos`) sorts it. `before` holds each loaded message as it was last written or read, and `saved` its place. A
// message that saves the same as before (see sameStored) isn't written again; one that was loaded and left is deleted;
// messages that were never loaded are never touched. Messages only ever join a chat at its end (see pushMessage), so
// places only grow: a message keeps its place while it is in order, and from the first one that has none (a new one,
// or one moved to the end) each gets the next whole place after the chat's last (the highest saved, also of one being
// deleted now), so nothing before it is rewritten and no place ever runs out.
export const planMessageWrites = (
  before: ReadonlyMap<string, Message>,
  now: Message[],
  saved: Map<string, number>,
): MessageWrites => {
  const ids = new Set<string>();
  const list = now.filter((message) => {
    if (ids.has(message.id)) {
      console.error('Two messages of a chat have the same id: the second one is not saved');

      return false;
    }

    ids.add(message.id);

    return true;
  });

  let last = 0;

  saved.forEach((pos) => {
    last = Math.max(last, Math.ceil(pos));
  });

  const ordered: number[] = [];
  let kept = -Infinity;
  let moving = false;

  list.forEach((message, i) => {
    const pos = saved.get(message.id);

    if (!moving && pos !== undefined && pos > kept) {
      ordered[i] = pos;
      kept = pos;

      return;
    }

    moving = true;
    last += 1;
    ordered[i] = last;
  });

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
