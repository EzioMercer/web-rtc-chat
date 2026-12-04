// The saved chats' database: one encrypted SQLite file in the browser's private file storage (OPFS).
export const CHAT_DB_FILE = '/chats.db';

// The pool of storage files SQLite keeps for it (the database and its journal), and how many to make at first.
export const CHAT_DB_POOL = 'chats';
export const CHAT_DB_POOL_FILES = 4;

// The database's layout (see chatDbWorker). There is no older layout to move from: anything else is started anew.
export const CHAT_DB_SCHEMA = 1;

// While a closed tab's worker still holds the files, opening them fails: tried again this many times, this far apart.
export const CHAT_DB_OPEN_TRIES = 6;
export const CHAT_DB_RETRY_MS = 250;

// Opening the database gives up after this long: when SQLite can't load (its file not downloaded), it never answers.
// Generous, for a slow phone compiling it the first time.
export const CHAT_DB_START_MS = 30_000;

// Rows written per request when a whole chat is written at once (a restored backup), so no request is huge.
export const CHAT_DB_ROWS_PER_WRITE = 2000;

// SQLite's codes for "not a database" (the file can't be read with this key) and "database or disk is full".
export const SQLITE_NOTADB = 26;
export const SQLITE_FULL = 13;

// The IndexedDB engine's database (see idbEngine), apart from kv: it holds everything saved after unlock.
export const IDB_DATA_NAME = 'web-rtc-chat-data';
export const IDB_DATA_VERSION = 1;
