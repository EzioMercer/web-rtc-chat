// The first bytes of every backup file: "P2PCHAT" and a zero byte.
export const MAGIC = new Uint8Array([0x50, 0x32, 0x50, 0x43, 0x48, 0x41, 0x54, 0x00]);

// The file layout's version: 6 has all the text first (also what is said in voice messages, once written out), then
// the files' contents and the saved map (see writeBackup). An
// older app refuses newer layouts; this one reads only its own (there is no older layout anyone kept).
export const BACKUP_FORMAT = 6;

export const EXTENSION = 'p2pchat';

// The plain header is a few hundred bytes; anything bigger is not a backup.
export const MAX_HEADER_BYTES = 4096;

// The largest record: a file piece, encrypted and maybe zipped (zipping never grows data by much).
export const MAX_RECORD_BYTES = 4 * 1024 * 1024;

// Unzipped, one record holds at most this much (a page of messages is far less); bigger means a damaged file or a
// "zip bomb".
export const MAX_UNZIPPED_BYTES = 64 * 1024 * 1024;

// Messages per Page record: a chat's messages are written in records of this many.
export const MESSAGES_PER_PAGE = 200;

// Files listed in one Files record, and contents in one Contents record.
export const LIST_PER_RECORD = 500;

// Texts of voice messages in one Speech record: an hour of speech is about 200 KB.
export const SPEECH_PER_RECORD = 50;

// Pieces of files read, zipped and encrypted (or decrypted) at once while one is written: a few keep all of a device's
// cores busy, and more would only fill the memory.
export const PIECES_AHEAD = 4;

// How often progress is reported to the screen.
export const PROGRESS_MS = 250;

// The error for a damaged backup file (a text key, see AppError).
export const DAMAGED = 'errors.backupDamaged' as const;
