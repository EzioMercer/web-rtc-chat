import type { Message, MessageAuthor } from '../chat/types.ts';

// Some characters of a text: where they start and how many (in UTF-16 units).
export type Span = {
  at: number;
  length: number;
};

// A word of a text as it is searched (see plainText), and where it stands there.
export type Word = Span & {
  word: string;
};

// The letters of a word with accents or of a language's own, by their places in it as it is searched (see marksOf).
export type Marks = Map<number, string>;

// What was typed between two spaces: its words as they are searched, and the marks typed in each (see askedPieces).
export type Piece = {
  words: string[];
  marks: Marks[];
};

// A message with the chat it is in.
export type ChatMessage = {
  chat: string;
  message: Message;
};

// A message a search found: what of its text to show, and the places found in that. `group`: how near it is to what was
// typed (see groupOf).
export type Found = {
  group: number;
  chat: string;
  id: string;
  from: MessageAuthor;
  at: number;
  text: string;
  spans: Span[];
};
