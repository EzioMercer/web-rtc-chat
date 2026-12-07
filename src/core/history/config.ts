// Files are saved in pieces of this size, each encrypted on its own, so a big file never has to be in memory twice.
export const FILE_CHUNK = 1024 * 1024;

// A chat is read this many messages at a time: its newest ones at unlock, then more as they are scrolled to (about
// 3 to 5 screens' worth).
export const PAGE_MESSAGES = 50;

// A chat is saved this long after its last change, so a burst of changes (typing, a file's progress) is one write.
export const SAVE_DELAY_MS = 300;
