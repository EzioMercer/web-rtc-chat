import type { Span } from '../../../core/search/types.ts';
import type { DeletedMessage, Message, ReplyPart } from '../../../core/chat/types.ts';
import type { TimeRange } from '../../../core/speech/types.ts';

// Where something was pressed on the page.
export type Point = { x: number; y: number };

// A message the list draws: a deleted one's marker draws nothing.
export type ShownMessage = Exclude<Message, DeletedMessage>;

// A message gone to, and the words of it to light up: a reply's part (see ReplyPart), or those a search was for.
// `stays`: lit until another one is gone to, not only for a moment. `focus`: the focus goes there too (from another
// window, whose own is gone).
export type Goal = { id: string; part?: ReplyPart; words?: string; stays?: boolean; focus?: true };

// The places in a message's words that are lit up, or in what is said in it; then `range` is when the first of them is
// said, which its sound shows too (also when this device has no text of it: no `spans`).
export type Lit = { spans: Span[]; range?: TimeRange; stays: boolean };

// What a message's line does in the list (see useRowPress, useMessageMenu). The same functions from one drawing of the
// list to the next, so a line is drawn again only when something of its own changes.
export type RowActs = {
  // Opens a message's menu at once, where it was pressed.
  openMenu: (id: string, at?: Point) => void;
  // Opens it, or closes it when it is open.
  toggleMenu: (id: string) => void;
  closeMenu: () => void;
  // A tap (at `when`) that opens the menu or closes it, unless it was the second of a double tap: then it says true.
  tapMenu: (id: string, at: Point, when: number) => boolean;
  // The browser's own double-click.
  doubleClick: (id: string) => void;
  react: (id: string, emoji: string) => void;
  reply: (id: string) => void;
  goTo: (id: string, part?: ReplyPart) => void;
  // Starts selecting messages with this one, or ticks or unticks it once they are being selected.
  pick: (id: string) => void;
};
