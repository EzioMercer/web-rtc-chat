import { MessageKind } from '../chat/types.ts';
import { data } from '../storage/data.ts';
import { placedMessages } from './placedMessages.ts';
import type { PlacedMessage } from './mergeRows.ts';

// The first message of `chat` saved at time `at` or later that is shown (a deleted one's marker isn't), or null.
export const savedFrom = async (chat: string, at: number): Promise<PlacedMessage | null> => {
  for (let from = at; ;) {
    const row = await data.messageFrom(chat, from);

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
