import type { Shelf } from '../chat/Shelf.ts';
import { MessageKind } from '../chat/types.ts';
import { data } from '../storage/data.ts';
import type { MessageRow } from '../storage/engineTypes.ts';
import { placedMessages } from './placedMessages.ts';
import type { PlacedMessage } from './mergeRows.ts';

// The first saved message at time `at` or later: of the whole chat, or of one of its lists.
const rowFrom = async (chat: string, at: number, shelf?: Shelf): Promise<MessageRow | null> => {
  const row = await data.messageFrom(chat, at);

  // Only the chat is found by time; the list goes on from that message's place.
  return row === null || shelf === undefined || row.shelves & 1 << shelf
    ? row
    : (await data.shelfAfter(chat, shelf, row.pos, 1))[0] ?? null;
};

// The first message of `chat` (only of its list `shelf`, if given) saved at time `at` or later that is shown (a deleted
// one's marker isn't), or null.
export const savedFrom = async (chat: string, at: number, shelf?: Shelf): Promise<PlacedMessage | null> => {
  for (let from = at; ;) {
    const row = await rowFrom(chat, from, shelf);

    if (!row) {
      return null;
    }

    const [placed] = placedMessages([row]);

    if (placed && placed.message.kind !== MessageKind.Deleted) {
      return placed;
    }

    from = row.at + 1;
  }
};
