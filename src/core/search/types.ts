import type { MessageAuthor } from '../chat/types.ts';

// Some characters of a text: where they start and how many (in UTF-16 units).
export type Span = {
  at: number;
  length: number;
};

// A word of a text as it is searched (see plainText), and where it stands there.
export type Word = Span & {
  word: string;
};

// A message a search found: what of its text to show, and the places found in that.
export type Found = {
  chat: string;
  id: string;
  from: MessageAuthor;
  at: number;
  text: string;
  spans: Span[];
};
