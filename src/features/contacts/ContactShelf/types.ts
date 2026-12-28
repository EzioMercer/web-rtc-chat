import type { Message } from '../../../core/chat/types.ts';

// What each line or tile of a list is given: its chat (the contact), what they are called here, and the start of today.
export type LineProps = {
  chat: string;
  name: string;
  today: number;
};

// Of any message on a list: whose it is and when it was written.
export type Listed = Pick<Message, 'id' | 'from' | 'at'>;

// What is drawn of a list in one month: the month's start and its messages, the newest first.
export type ShelfMonth = { start: number; messages: Message[] };
