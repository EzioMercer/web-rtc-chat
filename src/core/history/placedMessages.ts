import type { MessageRow } from '../storage/engineTypes.ts';
import { fromStored } from './fromStored.ts';
import type { PlacedMessage } from './mergeRows.ts';
import type { StoredMessage } from './types.ts';

// Saved rows as messages with their places; one that can't be read (or isn't what its row says) is skipped.
export const placedMessages = (rows: MessageRow[]): PlacedMessage[] => rows.flatMap((row) => {
  try {
    const message = fromStored(JSON.parse(row.data) as StoredMessage);

    return message.id === row.id ? [{ message, pos: row.pos }] : [];
  } catch (err) {
    console.error('A saved message could not be read', err);

    return [];
  }
});
