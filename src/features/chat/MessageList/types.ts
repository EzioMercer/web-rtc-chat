import type { ShownMessage } from '../MessageRow/types.ts';

// The messages of a day, under its label.
export type DayGroup = {
  // The day's start.
  day: number;
  // The group's key, which stays when more of the day is read: its day, and how many groups of the same day came
  // before it (only a device clock set wrong while the world's time wasn't known can bring a day back).
  key: string;
  // Its first shown message's time, for the label.
  at: number;
  messages: ShownMessage[];
};

// A window opened from a message's menu.
export enum QuestionKind {
  // Deleting it, or pinning or unpinning it where that can be for everyone too.
  Delete,
  Pin,
  Unpin,
  // Where to forward it.
  Forward,
  // Any other reaction (see ReactionDialog).
  React,
}

// Which window, for which message, and when it was asked.
export type Question = { kind: QuestionKind; id: string; at: number };
