import type { Shelf } from '../../../core/chat/Shelf.ts';
import type { Message } from '../../../core/chat/types.ts';

// The lists drawn a line each.
export type ShelfList = Exclude<Shelf, Shelf.Media>;

// What each line of a list is given: its chat (the contact), what they are called here, and the start of today.
export type LineProps = {
  chat: string;
  name: string;
  today: number;
};

// Of any message on a list: whose it is and when it was written.
export type Listed = Pick<Message, 'id' | 'from' | 'at'>;
