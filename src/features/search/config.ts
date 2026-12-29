// A search is asked this long after the last letter typed (ms).
export const SEARCH_DELAY_MS = 150;

// While what it found is shown, it is asked again this long after something changed in the chats (ms): a message
// deleted, edited or new.
export const SEARCH_AGAIN_MS = 1000;

// What the search before it found stays shown while the next one runs; one that takes longer than this (ms) has the
// waiting sign in its place.
export const SEARCH_SLOW_MS = 500;
