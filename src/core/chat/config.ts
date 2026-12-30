import { Shelf } from './Shelf.ts';

// The longest text message or caption (in UTF-16 units, as the text box counts them), sent or accepted: 2^14. Far more
// than anyone writes in a chat (Telegram and WhatsApp stop at 4,096), and well inside one control channel message (see
// MAX_CONTROL_CHARS).
export const MAX_TEXT_CHARS = 16_384;

// How many word-against-word comparisons an edit may take to find what changed (see makeEdit): far more than any
// real edit needs (the words before and after a change are left out first). Past it, everything between the first and
// the last change counts as replaced: right, only less exact for replies to some of its words.
export const EDIT_COMPARE_LIMIT = 4_000_000;

// How far past its length the end of a stretch of a sound may be (see fitsPart): a recording's length and the last
// word's end are measured apart. And the longest sound such a stretch is believed of: a day.
export const SOUND_SLACK_MS = 2_000;
export const MAX_SOUND_MS = 24 * 60 * 60_000;

// Notes: the chat with yourself. It has a key of its own, as the manual connection has, and is no contact: it never
// connects, nothing in it is ever sent, and what is added is there at once. Saved and backed up like any chat.
export const NOTES_KEY = 'notes';

// A picture's or video's longest side the app believes, in its own pixels (see Frame): as much as a JPEG can have.
export const MAX_FRAME_PX = 65_535;

// Every list a message can be on (see Shelf).
export const SHELVES = Object.values(Shelf).filter((value): value is Shelf => typeof value === 'number');
