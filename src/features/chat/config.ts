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
