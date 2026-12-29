// Files are saved in pieces of this size, each encrypted on its own, so a big file never has to be in memory twice.
export const FILE_CHUNK = 1024 * 1024;

// A saved file up to this big is played and downloaded whole: a few pieces of memory, no worker needed. A round video
// message, the longest too, fits: playing in a loop, it is decrypted once.
export const WHOLE_MAX_BYTES = 5 * 1024 * 1024;

// A chat is read this many messages at a time: its newest ones at unlock, then more as they are scrolled to (about
// 3 to 5 screens' worth).
export const PAGE_MESSAGES = 50;

// A chat is saved this long after a change, so the ones that follow it (a message sent, then confirmed; a file's
// progress) are one write. What must not be lost doesn't wait (see historySaver.saveNow).
export const SAVE_DELAY_MS = 300;
