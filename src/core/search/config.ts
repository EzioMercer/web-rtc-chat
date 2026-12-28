// The longest search, in characters.
export const MAX_SEARCH = 200;

// How many messages a search shows at first, and how many more each time its end is near.
export const SEARCH_PAGE = 50;

// The most messages a search gives: as many as one read does (MAX_READ_ROWS).
export const MAX_FOUND = 5000;

// What is shown of a longer message: this many characters, from a word at most so many before the first one found.
export const SNIPPET_LENGTH = 160;
export const SNIPPET_BEFORE = 25;

// Messages of a chat that isn't saved looked through at once, before the page gets a pause (see searchLoaded).
export const SEARCH_PIECE = 500;
