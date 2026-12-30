import { MessageKind } from '../chat/types.ts';
import { unpackSpeech } from '../speech/unpackSpeech.ts';
import type { MessageRow } from '../storage/engineTypes.ts';
import { fromStored } from './fromStored.ts';
import type { PlacedMessage } from './mergeRows.ts';
import type { StoredMessage } from './types.ts';

// Saved rows as messages with their places, and what is said in their files; one that can't be read (or isn't what its
// row says) is skipped.
export const placedMessages = (rows: MessageRow[]): PlacedMessage[] => rows.flatMap((row) => {
  try {
    const stored = fromStored(JSON.parse(row.data) as StoredMessage);
    const speech = row.speech === undefined ? null : unpackSpeech(row.speech);
    const message = speech && stored.kind === MessageKind.File ? { ...stored, speech } : stored;

    return message.id === row.id ? [{ message, pos: row.pos }] : [];
  } catch (err) {
    console.error('A saved message could not be read', err);

    return [];
  }
});
