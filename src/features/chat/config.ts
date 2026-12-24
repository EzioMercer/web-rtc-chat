// A file name longer than this (in characters as people see them) is shown cut in the middle (see shortFileName).
export const FILE_NAME_SHOWN = 100;

// How much of the end of a cut file name stays: its extension and the end of the name, which often tells files apart
// ("…-v2.pdf", "…-2026-12-07.jpg").
export const FILE_NAME_TAIL = 20;

// A text longer than this many lines shows only them, with Show more (see MessageText).
export const LONG_TEXT_LINES = 20;

// Even the narrowest bubble holds this many characters a line, so a shorter text with fewer line breaks can't be long
// and isn't measured.
export const MIN_LINE_CHARS = 15;

// The next page of a chat is read once the list is this many screens from the end of what is loaded, so scrolling
// rarely reaches it.
export const PRELOAD_SCREENS = 1;

// The Reply to selected words button stays this long after it is pressed (ms), though the selection is gone: a tap on
// a phone can clear the selection before its click comes (see SelectionReply).
export const SELECTION_PRESS_MS = 1500;

// The room kept between the words chosen and that button above the message field (px): words it would cover are
// moved up to here.
export const SELECTION_GAP = 16;

// The pinned messages' bar shows at most this many lines, one per pin, so each stays big enough to see however many
// are pinned; with more, the window slides along the strip of lines with the one shown (see pinMarks).
export const PIN_MARKS = 4;

// The reactions offered at the top of a message's menu; any other emoji through its + (see ReactionDialog).
export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

// A double tap or double-click on a message reacts with this (again: takes it away).
export const DOUBLE_TAP_REACTION = '❤️';

// Where a tap opens a message's menu, the menu waits this long for a second tap (ms) until double taps were measured
// (see doubleTaps)...
export const DOUBLE_TAP_WAIT = 500;
// ...then as long as the slowest of the last few, this many, with half of it added for a slower one...
export const DOUBLE_TAPS_KEPT = 4;
// ...but never shorter or longer than these (ms).
export const DOUBLE_TAP_MIN = 250;
export const DOUBLE_TAP_MAX = 1000;

// While a chat with unread messages is scrolled, or the page comes back into view, what is on screen is looked at
// this long after (ms), at most that often: its messages count as seen (see useSeenOnScreen).
export const SEEN_LOOK_MS = 200;

// A message counts as on screen once this much of it is (of its height, or of the list's for one taller than that).
export const SEEN_SHARE = 0.5;

// A saved picture, video or voice message is opened once it is this near the screen (px)...
export const OPEN_AHEAD = 600;
// ...and let go of once it is this far from it (see useFileUrl).
export const KEEP_NEAR = 3000;

// A picture or video is drawn at most this high (px)...
export const MEDIA_HEIGHT = 320;
// ...and, however narrow or flat, at least this big both ways if it is that big itself (a finger has to hit it): what
// doesn't fit is cut off.
export const MEDIA_LEAST = 44;
