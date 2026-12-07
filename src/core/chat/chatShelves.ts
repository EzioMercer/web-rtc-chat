import { Shelf } from './Shelf.ts';
import { shelfOf } from './shelfOf.ts';
import type { Message } from './types.ts';

export type Shelves = Record<Shelf, Message[]>;

// Worked out once per version of a chat: the store never changes a chat's list in place, so a list seen before has
// the same shelves.
const known = new WeakMap<readonly Message[], Shelves>();

// A chat's loaded messages on each list (see shelfOf), in the chat's order. Only what is loaded (see ChatState.gaps):
// a page showing a whole chat's lists needs them from the saved data, and this is the one place to read them.
export const chatShelves = (messages: readonly Message[]): Shelves => {
  const cached = known.get(messages);

  if (cached) {
    return cached;
  }

  const shelves: Shelves = { [Shelf.Media]: [], [Shelf.Files]: [], [Shelf.Voice]: [], [Shelf.Links]: [] };

  messages.forEach((message) => {
    const shelf = shelfOf(message);

    if (shelf !== undefined) {
      shelves[shelf].push(message);
    }
  });
  known.set(messages, shelves);

  return shelves;
};
