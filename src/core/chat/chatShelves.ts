import { Shelf } from './Shelf.ts';
import { shelvesOf } from './shelvesOf.ts';
import type { Message } from './types.ts';

export type Shelves = Record<Shelf, Message[]>;

// Worked out once per version of a chat, and of a message: the store never changes either in place, so one seen
// before has the same lists.
const known = new WeakMap<readonly Message[], Shelves>();
const lists = new WeakMap<Message, Shelf[]>();

const listsOf = (message: Message): Shelf[] => {
  const cached = lists.get(message) ?? shelvesOf(message);

  lists.set(message, cached);

  return cached;
};

// A chat's loaded messages on each list (see shelvesOf), in the chat's order. Only what is loaded (see Chat.gaps):
// the rest of a list is read with loadShelfOlder and loadShelfNewer.
export const chatShelves = (messages: readonly Message[]): Shelves => {
  const cached = known.get(messages);

  if (cached) {
    return cached;
  }

  const shelves: Shelves = { [Shelf.Media]: [], [Shelf.Files]: [], [Shelf.Voice]: [], [Shelf.Links]: [] };

  messages.forEach(message => listsOf(message).forEach(shelf => shelves[shelf].push(message)));
  known.set(messages, shelves);

  return shelves;
};
