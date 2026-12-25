import { shelvesOf } from '../chat/shelvesOf.ts';
import type { MessageRow } from '../storage/engineTypes.ts';
import type { StoredMessage } from './types.ts';

// The row a message is saved as (see MessageRow), at place `pos` of its chat.
export const messageRow = (message: StoredMessage, pos: number): MessageRow => ({
  id: message.id,
  pos,
  at: Number.isFinite(message.at) ? Math.trunc(message.at) : 0,
  shelves: shelvesOf(message).reduce((mask, shelf) => mask | 1 << shelf, 0),
  data: JSON.stringify(message),
});
