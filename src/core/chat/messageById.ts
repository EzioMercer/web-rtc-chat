import { messageIndex } from './messageIndex.ts';
import type { Message } from './types.ts';

// The message with this id in a chat, if it has one (a marker of a deleted one counts). Every lookup by id goes
// through here (or messageIndex), so a chat read in parts later changes only these two.
export const messageById = (list: Message[] | undefined, id: string): Message | undefined => (
  list?.[messageIndex(list, id)]
);
