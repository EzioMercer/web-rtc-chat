// The SQLite engine's database: one encrypted file in the browser's private file storage (OPFS).
export const SQLITE_FILE = '/data.db';

// The pool of storage files SQLite keeps for it (the database and its journal), and how many to make at first.
export const SQLITE_POOL = 'data';
export const SQLITE_POOL_FILES = 4;

// The database's layout (see sqliteWorker). There is no older layout to move from.
export const SQLITE_SCHEMA = 2;

// The encryption's settings, written out rather than left to the library's defaults, so a version with other
// defaults still opens the file: ChaCha20-Poly1305, its key put through PBKDF2-SHA256 this many times. Once is enough:
// doing it thousands of times makes guessing a password slow, and this key is 32 random bytes nobody can guess (a
// passphrase is stretched before that, see stretchPassphrase). It would only make every start slower.
export const SQLITE_CIPHER = 'chacha20';
export const SQLITE_KDF_ITER = 1;
export const SQLITE_LEGACY = 0;

// The statements that set the encryption up before the key is given, and those that read the settings back (a
// library that renamed one would ignore it and use its own). Also run by the test that opens an older version's file.
export const SQLITE_CIPHER_SETUP = [
  `PRAGMA cipher = '${SQLITE_CIPHER}'`,
  `PRAGMA kdf_iter = ${SQLITE_KDF_ITER}`,
  `PRAGMA legacy = ${SQLITE_LEGACY}`,
];
export const SQLITE_CIPHER_CHECK: [string, number][] = [
  ['PRAGMA kdf_iter', SQLITE_KDF_ITER],
  ['PRAGMA legacy', SQLITE_LEGACY],
];

// While a closed tab's worker still holds a file (SQLite's, or a saved file's content), opening or deleting it fails:
// tried again this many times, this far apart.
export const HELD_TRIES = 6;
export const HELD_RETRY_MS = 250;

// Opening the database gives up after this long (then IndexedDB is used, for a new identity). Generous, for a slow
// phone compiling SQLite the first time.
export const SQLITE_START_MS = 30_000;

// SQLite's codes for "not a database" (the file can't be read with this key) and "database or disk is full".
export const SQLITE_NOTADB = 26;
export const SQLITE_FULL = 13;

// The IndexedDB engine's database (see idbEngine), apart from kv: it holds everything saved after unlock.
export const IDB_DATA_NAME = 'web-rtc-chat-data';
export const IDB_DATA_VERSION = 2;

// Messages copied per transaction when the data moves from IndexedDB to SQLite.
export const MOVE_ROWS = 2000;

// Small pictures copied per transaction in the same move (some 20 KB each).
export const MOVE_THUMBS = 100;

// The most messages one read gives (a chat is read in pages: see Engine), and the most ids one read looks for.
export const MAX_READ_ROWS = 5000;

// Saved files' content (see fileStore): with SQLite, one file per content in this folder of the browser's private
// file storage, named by the content's random id; with IndexedDB, the pieces in a database of their own.
export const FILES_DIR = 'files';
export const IDB_FILES_NAME = 'web-rtc-chat-files';
export const IDB_FILES_VERSION = 1;

// A content's file stays open this long after its last use: reading or writing it goes piece by piece, and opening and
// closing it for each piece takes most of the time. At most this many are open at once.
export const FILE_OPEN_MS = 500;
export const MAX_OPEN_FILES = 8;

// What encryption adds to each piece: its 12-byte IV and 16-byte tag (see sealBytes). Pieces lie one after another
// in a file, each at a place worked out from its number.
export const PIECE_SEAL_EXTRA = 28;

// Pieces written per IndexedDB transaction: big enough to be quick, small enough not to hold much memory.
export const PIECES_PER_WRITE = 4;

// Pieces copied at once when files move from IndexedDB to their files (see moveFiles), then deleted from IndexedDB
// together: at most this much (16 MB) is ever saved twice, and the deletes cost next to nothing.
export const MOVE_PIECES = 16;
