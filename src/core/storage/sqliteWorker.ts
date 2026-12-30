// The SQLite engine (see engineTypes), in a worker of its own: encrypted SQLite (SQLite3 Multiple Ciphers) in the
// browser's private file storage, through SQLite's "opfs-sahpool" files (no special server headers needed; one tab
// at a time, which claimTab ensures), or, where the browser gives none, in a file kept in IndexedDB (see openIdbFile).
// It runs only the fixed statements below: what comes from the page is only ever bound as a value, never written into
// SQL, and is checked first.
import sqlite3InitModule, {
  type Database,
  type Sqlite3,
  type Sqlite3Error,
  type SqlValue,
  type Statement,
} from '../../vendor/sqlite3mc/sqlite3.mjs';
import { SHELVES } from '../chat/config.ts';
import { Shelf } from '../chat/Shelf.ts';
import { NoteType } from '../chat/types.ts';
import { askedPieces } from '../search/askedPieces.ts';
import { MAX_SEARCH } from '../search/config.ts';
import { nearestSaved } from '../search/nearestSaved.ts';
import { saidWords } from '../search/saidWords.ts';
import { savedWords } from '../search/savedWords.ts';
import { searchMatch } from '../search/searchMatch.ts';
import { SearchScope } from '../search/SearchScope.ts';
import type { Found } from '../search/types.ts';
import { SpeechState } from '../speech/SpeechState.ts';
import type { SpeechRow } from '../speech/types.ts';
import { pause } from '../../utils/pause.ts';
import {
  MAX_READ_ROWS,
  SQLITE_CIPHER_CHECK,
  SQLITE_CIPHER_SETUP,
  SQLITE_FILE,
  SQLITE_FULL,
  SQLITE_POOL,
  SQLITE_POOL_FILES,
  SQLITE_SCHEMA,
} from './config.ts';
import {
  type BlobRow,
  type Change,
  ChangeType,
  type MessageRow,
  ValueName,
  type ChatInfoRow,
  type SavedAttachment,
  type SpeechCount,
  type UnwrittenRow,
} from './engineTypes.ts';
import { installIdbVfs } from './installIdbVfs.ts';
import { type IdbFile, openIdbFile } from './openIdbFile.ts';
import {
  type SqliteAnswer,
  type SqliteFailure,
  type SqliteMessage,
  SqliteOp,
  type SqliteReply,
  type SqliteRequest,
  SqliteTrouble,
} from './sqliteTypes.ts';
import { StorePlace } from './StorePlace.ts';
import { whileHeld } from './whileHeld.ts';

// What is said in a message's file (see SpeechRow), where it is written out. Asked only of files.
const SPEECH = `CASE WHEN shelves & ${1 << Shelf.Media | 1 << Shelf.Files | 1 << Shelf.Voice} THEN (
    SELECT texts.data FROM attachments JOIN texts ON texts.blob = attachments.blob
    WHERE attachments.chat = messages.chat AND attachments.message = messages.id
      AND texts.state = ${SpeechState.Written}
  ) END`;
// A message as it is read (see messageRows).
const MESSAGE = `id, pos, at, shelves, data, ${SPEECH}`;

// Takes the words of messages out of the list of words, or puts them in. It keeps only the words of a row, not the row,
// so all of them are named again to take them out: what is written in the message, and what is said in its file, as
// it was (`said`; NULL: nothing).
const takeWords = (said: string, from: string) => `INSERT INTO words (words, rowid, text, said)
  SELECT 'delete', num, saved_words(messages.data), ${said} FROM ${from};`;

const putWords = (said: string, from: string) => `INSERT INTO words (rowid, text, said)
  SELECT num, saved_words(messages.data), ${said} FROM ${from};`;

// What is said in the content that row `row` of a trigger (of attachments or texts) names.
const saidIn = (row: string) => `(SELECT said_words(data) FROM texts WHERE blob = ${row}.blob)`;

const hasText = (row: string) => `EXISTS (SELECT 1 FROM texts WHERE blob = ${row}.blob AND data <> '')`;

// What is said in the file of the message that row `row` of a trigger is.
const saidBy = (row: string) => `(SELECT said_words(texts.data) FROM attachments
  JOIN texts ON texts.blob = attachments.blob
  WHERE attachments.chat = ${row}.chat AND attachments.message = ${row}.id)`;

// The message a row of attachments ties to its content, and all those that have the content a row of texts is about.
const messageOf = (row: string) => `messages WHERE chat = ${row}.chat AND id = ${row}.message`;

const messagesWith = (row: string) => `attachments CROSS JOIN messages
  ON messages.chat = attachments.chat AND messages.id = attachments.message WHERE attachments.blob = ${row}.blob`;

const SQL = {
  // The key can't be bound in a PRAGMA: it is written in only after checking it is exactly 64 hex digits.
  key: (key: string) => `PRAGMA hexkey = '${key}'`,
  check: 'SELECT count(*) FROM sqlite_master',
  settings: {
    // One tab at a time (claimTab), so SQLite may keep the file to itself; the journal is emptied, not deleted.
    [StorePlace.Files]: 'PRAGMA locking_mode = EXCLUSIVE; PRAGMA journal_mode = TRUNCATE',
    // Only the database is a file there. Not to itself: it looks each time whether the file changed, as a transaction
    // that couldn't be saved is undone (see openIdbFile).
    [StorePlace.IndexedDb]: 'PRAGMA journal_mode = MEMORY; PRAGMA temp_store = MEMORY',
  },
  // What is deleted is gone from the file too: SQLite would leave it there until something else takes its place.
  wipe: 'PRAGMA secure_delete = ON',
  schemaVersion: 'PRAGMA user_version',
  // A message's `num` is its time (ms) with three more digits, which tell apart those of the same moment (see
  // putMessage): the word list has nothing else of a message, so what it finds is in the order of time by itself.
  // `words` has the words of every message (see savedWords) and what is said in its file (see saidWords), each in a
  // column of its own: SQLite's own sorted list of words with the rows that have each (FTS5), inside the same encrypted
  // file. It keeps only the words, not the texts again. They come to it as they are to be found, so its own reading
  // only cuts them at the spaces. The triggers keep it in step with the messages, their files and what is said in
  // those, in the same transaction, whatever writes them. Words are taken out by naming them again, and really are
  // (secure-delete). `texts`: what is said in a content (see SpeechRow).
  create: `CREATE TABLE vals (name INTEGER PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE messages (
      num INTEGER PRIMARY KEY,
      chat TEXT NOT NULL,
      id TEXT NOT NULL,
      pos REAL NOT NULL,
      at INTEGER NOT NULL,
      shelves INTEGER NOT NULL,
      data TEXT NOT NULL,
      UNIQUE (chat, id)
    );
    CREATE INDEX messages_order ON messages (chat, pos);
    CREATE INDEX messages_time ON messages (chat, at, pos);
    ${SHELVES.map(shelf => `CREATE INDEX messages_shelf_${shelf} ON messages (chat, pos)
      WHERE shelves & ${1 << shelf};`).join('\n')}
    CREATE TABLE attachments (chat TEXT NOT NULL, message TEXT NOT NULL, blob TEXT NOT NULL, UNIQUE (chat, message));
    CREATE INDEX attachments_blob ON attachments (blob);
    CREATE TABLE blobs (id TEXT NOT NULL UNIQUE, size INTEGER NOT NULL, count INTEGER NOT NULL, hash TEXT NOT NULL);
    CREATE TABLE thumbs (blob TEXT NOT NULL UNIQUE, bytes BLOB NOT NULL);
    CREATE TABLE texts (blob TEXT NOT NULL UNIQUE, state INTEGER NOT NULL, language TEXT NOT NULL, data TEXT NOT NULL);
    CREATE TABLE map (id TEXT NOT NULL UNIQUE, bytes BLOB NOT NULL);
    CREATE TABLE chat_info (chat TEXT NOT NULL UNIQUE, data TEXT NOT NULL);
    CREATE VIRTUAL TABLE words USING fts5(text, said, content = '',
      tokenize = "unicode61 remove_diacritics 0 categories 'L* N* Co M* So'");
    INSERT INTO words (words, rank) VALUES ('secure-delete', 1);
    CREATE TRIGGER words_put AFTER INSERT ON messages BEGIN
      INSERT INTO words (rowid, text, said) VALUES (new.num, saved_words(new.data), ${saidBy('new')});
    END;
    CREATE TRIGGER words_change AFTER UPDATE OF num, data ON messages
    WHEN old.num <> new.num OR saved_words(old.data) <> saved_words(new.data)
    BEGIN
      INSERT INTO words (words, rowid, text, said)
        VALUES ('delete', old.num, saved_words(old.data), ${saidBy('old')});
      INSERT INTO words (rowid, text, said) VALUES (new.num, saved_words(new.data), ${saidBy('new')});
    END;
    CREATE TRIGGER words_delete AFTER DELETE ON messages BEGIN
      INSERT INTO words (words, rowid, text, said)
        VALUES ('delete', old.num, saved_words(old.data), ${saidBy('old')});
    END;
    CREATE TRIGGER said_tied AFTER INSERT ON attachments WHEN ${hasText('new')} BEGIN
      ${takeWords('NULL', messageOf('new'))}
      ${putWords(saidIn('new'), messageOf('new'))}
    END;
    CREATE TRIGGER said_moved AFTER UPDATE OF blob ON attachments
    WHEN old.blob <> new.blob AND (${hasText('old')} OR ${hasText('new')})
    BEGIN
      ${takeWords(saidIn('old'), messageOf('new'))}
      ${putWords(saidIn('new'), messageOf('new'))}
    END;
    CREATE TRIGGER said_untied AFTER DELETE ON attachments WHEN ${hasText('old')} BEGIN
      ${takeWords(saidIn('old'), messageOf('old'))}
      ${putWords('NULL', messageOf('old'))}
    END;
    CREATE TRIGGER said_put AFTER INSERT ON texts WHEN new.data <> '' BEGIN
      ${takeWords('NULL', messagesWith('new'))}
      ${putWords('said_words(new.data)', messagesWith('new'))}
    END;
    CREATE TRIGGER said_change AFTER UPDATE OF data ON texts WHEN old.data <> new.data BEGIN
      ${takeWords('said_words(old.data)', messagesWith('new'))}
      ${putWords('said_words(new.data)', messagesWith('new'))}
    END;
    CREATE TRIGGER said_delete AFTER DELETE ON texts WHEN old.data <> '' BEGIN
      ${takeWords('said_words(old.data)', messagesWith('old'))}
      ${putWords('NULL', messagesWith('old'))}
    END;
    PRAGMA user_version = ${SQLITE_SCHEMA}`,
  // Around the deleting of whole chats: taking their words out one message after another takes seconds in a long one,
  // so they are only marked, and the list is written anew without them.
  markWords: `INSERT INTO words (words, rank) VALUES ('secure-delete', 0)`,
  rewriteWords: `INSERT INTO words (words) VALUES ('optimize')`,
  wipeWords: `INSERT INTO words (words, rank) VALUES ('secure-delete', 1)`,
  hasWords: 'SELECT 1 FROM words WHERE words MATCH ? LIMIT 1',
  // From the newest message back (CROSS JOIN: the word list leads, in the order of `num`).
  withWords: `SELECT num, chat, data, ${SPEECH} FROM words CROSS JOIN messages ON num = words.rowid
    WHERE words MATCH ? AND words.rowid < ? ORDER BY words.rowid DESC`,
  // The + keeps SQLite from reading every message found just to sort them.
  searchChat: `SELECT id FROM messages INDEXED BY messages_order
    WHERE chat = ? AND +num IN (SELECT rowid FROM words WHERE words MATCH ?) ORDER BY pos DESC LIMIT ?`,
  value: 'SELECT value FROM vals WHERE name = ?',
  setValue: 'INSERT INTO vals (name, value) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET value = excluded.value',
  chats: 'SELECT chat FROM messages UNION SELECT chat FROM attachments UNION SELECT chat FROM chat_info',
  lastMessages: `SELECT ${MESSAGE} FROM messages WHERE chat = ? ORDER BY pos DESC LIMIT ?`,
  messagesBefore: `SELECT ${MESSAGE} FROM messages WHERE chat = ? AND pos < ?
    ORDER BY pos DESC LIMIT ?`,
  messagesAfter: `SELECT ${MESSAGE} FROM messages WHERE chat = ? AND pos > ? ORDER BY pos LIMIT ?`,
  firstMessages: `SELECT ${MESSAGE} FROM messages WHERE chat = ? ORDER BY pos LIMIT ?`,
  // Each list through an index of its own, which holds only the messages on it: as quick in a chat of any length. By
  // list, written out beforehand.
  shelfBefore: Object.fromEntries(SHELVES.map(shelf => [shelf, `SELECT ${MESSAGE}
    FROM messages INDEXED BY messages_shelf_${shelf}
    WHERE chat = ? AND shelves & ${1 << shelf} AND pos < ? ORDER BY pos DESC LIMIT ?`])),
  shelfLast: Object.fromEntries(SHELVES.map(shelf => [shelf, `SELECT ${MESSAGE}
    FROM messages INDEXED BY messages_shelf_${shelf}
    WHERE chat = ? AND shelves & ${1 << shelf} ORDER BY pos DESC LIMIT ?`])),
  // No place (null): from the list's start (9e999 is more than any number), up to its end.
  shelfAfter: Object.fromEntries(SHELVES.map(shelf => [shelf, `SELECT ${MESSAGE}
    FROM messages INDEXED BY messages_shelf_${shelf}
    WHERE chat = ? AND shelves & ${1 << shelf} AND pos > ifnull(?, -9e999) ORDER BY pos LIMIT ?`])),
  shelfCount: Object.fromEntries(SHELVES.map(shelf => [shelf, `SELECT count(*)
    FROM messages INDEXED BY messages_shelf_${shelf}
    WHERE chat = ? AND shelves & ${1 << shelf} AND pos > ? AND pos < ifnull(?, 9e999)`])),
  messageById: `SELECT ${MESSAGE} FROM messages WHERE chat = ? AND id = ?`,
  // Through messages_time: straight to the time, however long the chat.
  messageFrom: `SELECT ${MESSAGE} FROM messages WHERE chat = ? AND at >= ? ORDER BY at, pos LIMIT 1`,
  messageCount: 'SELECT count(*) FROM messages WHERE chat = ?',
  // Its number is the one after the last of the same moment, or that moment's first. When a moment's thousand are all
  // taken, they go on into the next one's: the first that is free. A message keeps its number until its time changes.
  putMessage: `INSERT INTO messages (num, chat, id, pos, at, shelves, data) VALUES (
      coalesce(
        (SELECT num + 1 FROM messages AS last
          WHERE num >= (SELECT max(num) FROM messages WHERE num BETWEEN ?4 * 1000 AND ?4 * 1000 + 999)
            AND NOT EXISTS (SELECT 1 FROM messages WHERE num = last.num + 1)
          ORDER BY num LIMIT 1),
        ?4 * 1000
      ), ?1, ?2, ?3, ?4, ?5, ?6)
    ON CONFLICT (chat, id) DO UPDATE SET num = iif(at = excluded.at, num, excluded.num), pos = excluded.pos,
      at = excluded.at, shelves = excluded.shelves, data = excluded.data`,
  deleteMessage: 'DELETE FROM messages WHERE chat = ? AND id = ?',
  deleteChatMessages: 'DELETE FROM messages WHERE chat = ?',
  deleteChatAttachments: 'DELETE FROM attachments WHERE chat = ?',
  chatInfo: 'SELECT chat, data FROM chat_info',
  setChatInfo: 'INSERT INTO chat_info (chat, data) VALUES (?, ?) ON CONFLICT (chat) DO UPDATE SET data = excluded.data',
  deleteChatInfo: 'DELETE FROM chat_info WHERE chat = ?',
  attachments: `SELECT chat, message, blob,
    EXISTS (SELECT 1 FROM messages WHERE messages.chat = attachments.chat AND messages.id = attachments.message)
    FROM attachments`,
  attach: `INSERT INTO attachments (chat, message, blob) VALUES (?, ?, ?)
    ON CONFLICT (chat, message) DO UPDATE SET blob = excluded.blob`,
  detach: 'DELETE FROM attachments WHERE chat = ? AND message = ?',
  blobs: 'SELECT id, size, count, hash FROM blobs',
  putBlob: `INSERT INTO blobs (id, size, count, hash) VALUES (?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET size = excluded.size, count = excluded.count, hash = excluded.hash`,
  deleteBlob: 'DELETE FROM blobs WHERE id = ?',
  thumb: 'SELECT bytes FROM thumbs WHERE blob = ?',
  putThumb: 'INSERT INTO thumbs (blob, bytes) VALUES (?, ?) ON CONFLICT (blob) DO UPDATE SET bytes = excluded.bytes',
  deleteThumb: 'DELETE FROM thumbs WHERE blob = ?',
  speech: 'SELECT state, language, data FROM texts WHERE blob = ?',
  putSpeech: `INSERT INTO texts (blob, state, language, data) VALUES (?, ?, ?, ?)
    ON CONFLICT (blob) DO UPDATE SET state = excluded.state, language = excluded.language, data = excluded.data`,
  deleteSpeech: 'DELETE FROM texts WHERE blob = ?',
  clearSpeech: 'DELETE FROM texts',
  copySpeech: `INSERT OR IGNORE INTO texts (blob, state, language, data)
    SELECT ?, state, language, data FROM texts WHERE blob = ?`,
  // Through the voice messages' own index, which has their numbers too: messages themselves are read only for whether
  // they are round videos.
  unwritten: `SELECT num, messages.chat, id FROM messages INDEXED BY messages_shelf_${Shelf.Voice}
    JOIN attachments ON attachments.chat = messages.chat AND attachments.message = messages.id
    LEFT JOIN texts ON texts.blob = attachments.blob
    WHERE shelves & ${1 << Shelf.Voice} AND num < ?
      AND (state IS NULL OR (state = ${SpeechState.Missing} AND language IN (SELECT value FROM json_each(?))))
      AND (? OR json_extract(messages.data, '$.note.type') = ${NoteType.Voice})
    ORDER BY num DESC LIMIT ?`,
  speechCounts: `SELECT state, ifnull(language, '') AS spoken,
      json_extract(messages.data, '$.note.type') = ${NoteType.Video} AS video, count(*)
    FROM messages INDEXED BY messages_shelf_${Shelf.Voice}
    JOIN attachments ON attachments.chat = messages.chat AND attachments.message = messages.id
    LEFT JOIN texts ON texts.blob = attachments.blob
    WHERE shelves & ${1 << Shelf.Voice} GROUP BY state, spoken, video`,
  speechLanguages: `SELECT language, count(*) FROM texts
    WHERE state = ${SpeechState.Written} AND language <> '' GROUP BY language`,
  chatSpeechLanguages: `SELECT language, count(*) FROM attachments JOIN texts ON texts.blob = attachments.blob
    WHERE chat = ? AND state = ${SpeechState.Written} AND language <> '' GROUP BY language`,
  mapPieceIds: 'SELECT id FROM map',
  mapPiece: 'SELECT bytes FROM map WHERE id = ?',
  putMapPiece: 'INSERT INTO map (id, bytes) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET bytes = excluded.bytes',
  deleteMapPiece: 'DELETE FROM map WHERE id = ?',
  clearMap: 'DELETE FROM map',
};

// SQLite's own code, under the name the build gives it (it would look for "sqlite3.wasm" next to this file).
const WASM_URL = new URL('../../vendor/sqlite3mc/sqlite3.wasm', import.meta.url).href;
const KEY = /^[0-9a-f]{64}$/;
// A content's fingerprint: SHA-256 in hex.
const FINGERPRINT = /^[0-9a-f]{64}$/;
// Contact, file and map piece ids are short and random; message ids are short too (nanoid, "p." and theirs, checked
// when they arrive).
const MAX_NAME = 64;
const MAX_ID = 256;
const SPEECH_STATES = new Set(Object.values(SpeechState).filter(value => typeof value === 'number'));
// Asks the list of words for what fits `match` in the columns a search looks in.
const SCOPES: Record<SearchScope, (match: string) => string> = {
  [SearchScope.All]: match => match,
  [SearchScope.Text]: match => `{text} : (${match})`,
  [SearchScope.Voice]: match => `{said} : (${match})`,
};
// The most languages one question names.
const MAX_LANGUAGES = 500;
const VALUE_NAMES = new Set(Object.values(ValueName).filter(value => typeof value === 'number'));

let sqlite3: Sqlite3 | null = null;
// The name of the encrypting layer over where the file lies, once it is there.
let layer: string | null = null;
let db: Database | null = null;
// The database's file, where it is kept in IndexedDB.
let kept: IdbFile | null = null;

// SQLite's own code didn't start.
class NotStarted extends Error {
  readonly trouble: SqliteTrouble;

  constructor(cause: unknown) {
    super(`SQLite could not start: ${String(cause)}`);
    this.trouble = cause instanceof WebAssembly.CompileError ? SqliteTrouble.Refused : SqliteTrouble.NotDownloaded;
  }
}

const fail = (what: string): never => {
  throw new Error(`Saved data: bad ${what}`);
};

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0
  && value.length <= max;

const name = (value: unknown): string => (isText(value, MAX_NAME) ? value : fail('name'));

const id = (value: unknown): string => (isText(value, MAX_ID) ? value : fail('id'));

const count = (value: unknown): number => (Number.isSafeInteger(value) && (value as number) >= 0
  ? value as number
  : fail('number'));

const bytes = (value: unknown): Uint8Array<ArrayBuffer> => (value instanceof Uint8Array
  ? value as Uint8Array<ArrayBuffer>
  : fail('bytes'));

const fingerprint = (value: unknown): string => (typeof value === 'string' && FINGERPRINT.test(value)
  ? value
  : fail('fingerprint'));

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? value as T[] : fail('list'));

const limit = (value: unknown): number => (Number.isSafeInteger(value) && (value as number) > 0
  && (value as number) <= MAX_READ_ROWS
  ? value as number
  : fail('limit'));

const place = (value: unknown): number => (Number.isFinite(value) ? value as number : fail('place'));

const time = (value: unknown): number => (Number.isSafeInteger(value) ? value as number : fail('time'));

const valueName = (value: unknown): number => (VALUE_NAMES.has(value as number) ? value as number : fail('value'));

const shelfOf = (value: unknown): Shelf => (SHELVES.includes(value as Shelf) ? value as Shelf : fail('list'));

const scopeOf = (value: unknown): SearchScope => (Object.hasOwn(SCOPES, value as number)
  ? value as SearchScope
  : fail('scope'));

// A language's code, or '' for none.
const languageOf = (value: unknown): string => (value === '' ? '' : name(value));

const speechRow = ({ state, language, data }: SpeechRow): SqlValue[] => [
  SPEECH_STATES.has(state) ? state : fail('state'),
  languageOf(language),
  typeof data === 'string' ? data : fail('text'),
];

// What was typed to search for.
const search = (value: unknown): string => (isText(value, MAX_SEARCH) ? value : fail('search'));

const row = (value: MessageRow): SqlValue[] => {
  if (!Number.isFinite(value?.pos) || !Number.isSafeInteger(value.at) || typeof value.data !== 'string') {
    fail('row');
  }

  return [id(value.id), value.pos, value.at, count(value.shelves), value.data];
};

// SQLite, or a failure at once when its code can't be downloaded or run (its own loader would never answer then).
const load = (): Promise<Sqlite3> => new Promise((resolve, reject) => {
  sqlite3InitModule({
    print: () => undefined,
    printErr: (...args) => console.warn(...args),
    instantiateWasm: (imports, onSuccess) => {
      WebAssembly.instantiateStreaming(fetch(WASM_URL, { credentials: 'same-origin' }), imports)
        .then(({ instance, module }) => onSuccess(instance, module))
        .catch((err: unknown) => reject(new NotStarted(err)));

      return {};
    },
  }).then(resolve, reject);
});

// Where SQLite finds its file: the browser's private file storage (a tab closed a moment ago may still hold the files:
// see whileHeld), or IndexedDB.
const openPlace = async (loaded: Sqlite3, place: StorePlace): Promise<string> => {
  if (place === StorePlace.IndexedDb) {
    kept = await openIdbFile();

    return installIdbVfs(loaded, kept);
  }

  const pool = await whileHeld(() => loaded.installOpfsSAHPoolVfs({
    name: SQLITE_POOL,
    initialCapacity: SQLITE_POOL_FILES,
  }));

  return pool.vfsName;
};

// SQLite with its encrypting layer over `place`: both stay as long as this worker.
const start = async (place: StorePlace): Promise<{ loaded: Sqlite3; vfs: string }> => {
  sqlite3 ??= await load();

  if (!layer) {
    const below = await openPlace(sqlite3, place);

    if (sqlite3.capi.sqlite3mc_vfs_create(below, 0) !== 0) {
      throw new Error('Saved data: encryption could not start');
    }

    layer = `multipleciphers-${below}`;
  }

  return { loaded: sqlite3, vfs: layer };
};

const close = () => {
  db?.close();
  db = null;
};

// Where the file is kept in IndexedDB, what SQLite wrote goes there now.
const save = async () => {
  try {
    await kept?.save();
  } catch (err) {
    const full = (err as DOMException | null)?.name === 'QuotaExceededError';

    throw full ? Object.assign(new Error('Saved data: the device is full'), { resultCode: SQLITE_FULL }) : err;
  }
};

const rows = (sql: string, bind: SqlValue[] = []) => (db ?? fail('state: not open'))
  .exec({ sql, bind, rowMode: 'array', returnValue: 'resultRows' });

const open = async (key: string, place: StorePlace, fresh: boolean): Promise<SqliteAnswer> => {
  if (!KEY.test(key)) {
    fail('key');
  }

  const { loaded, vfs } = await start(place);

  close();

  const opened = new loaded.oo1.DB({ filename: SQLITE_FILE, flags: fresh ? 'c' : 'w', vfs });

  try {
    // Named, with its settings, so a library update with other defaults still opens the file.
    SQLITE_CIPHER_SETUP.forEach(sql => opened.exec(sql));
    SQLITE_CIPHER_CHECK.forEach(([sql, expected]) => {
      const set = opened.exec({ sql, rowMode: 'array', returnValue: 'resultRows' })[0]?.[0];

      if (Number(set) !== expected) {
        throw new Error(`Saved data: the encryption setting didn't take (${sql}: ${String(set)})`);
      }
    });

    opened.exec(SQL.key(key));
    // The first read checks the key: a wrong one fails here (SQLITE_NOTADB).
    opened.exec(SQL.check);
    opened.exec(SQL.settings[place]);
    opened.exec(SQL.wipe);
    opened.createFunction('said_words', (_context, data) => saidWords(String(data ?? '')), {
      deterministic: true,
      innocuous: true,
    });
    opened.createFunction('saved_words', (_context, data) => savedWords(String(data)), {
      deterministic: true,
      innocuous: true,
    });
  } catch (err) {
    opened.close();
    throw err;
  }

  db = opened;

  const version = rows(SQL.schemaVersion)[0]?.[0];

  if (version === 0) {
    db.transaction(tx => tx.exec(SQL.create));
    await save();
  } else if (version !== SQLITE_SCHEMA) {
    close();
    throw new Error(`Saved data: unknown layout ${String(version)}`);
  }

  return null;
};

// One change, checked, as the statements it runs: [sql, values] pairs.
const statements = (change: Change): [string, SqlValue[]][] => {
  switch (change?.type) {
    case ChangeType.SetValue:
      return [[SQL.setValue, [valueName(change.name), typeof change.value === 'string' ? change.value : fail('text')]]];
    case ChangeType.PutMessages: {
      const chat = name(change.chat);

      return list<MessageRow>(change.rows).map(message => [SQL.putMessage, [chat, ...row(message)]]);
    }
    case ChangeType.DeleteMessages: {
      const chat = name(change.chat);

      return list<string>(change.ids).map(message => [SQL.deleteMessage, [chat, id(message)]]);
    }
    case ChangeType.DeleteChat:
      return [
        [SQL.deleteChatMessages, [name(change.chat)]],
        [SQL.deleteChatAttachments, [name(change.chat)]],
        [SQL.deleteChatInfo, [name(change.chat)]],
      ];
    case ChangeType.SetChatInfo: {
      const chat = name(change.chat);

      if (change.data === null) {
        return [[SQL.deleteChatInfo, [chat]]];
      }

      return [[SQL.setChatInfo, [chat, typeof change.data === 'string' ? change.data : fail('text')]]];
    }
    case ChangeType.Attach: {
      const { chat, message, blob } = change.attachment ?? fail('attachment');

      return [[SQL.attach, [name(chat), id(message), name(blob)]]];
    }
    case ChangeType.Detach:
      return [[SQL.detach, [name(change.chat), id(change.message)]]];
    case ChangeType.PutBlob: {
      const blob = change.blob ?? fail('blob');

      return [[SQL.putBlob, [name(blob.id), count(blob.size), count(blob.count), fingerprint(blob.hash)]]];
    }
    case ChangeType.DeleteBlob:
      return [
        [SQL.deleteBlob, [name(change.id)]],
        [SQL.deleteThumb, [name(change.id)]],
        [SQL.deleteSpeech, [name(change.id)]],
      ];
    case ChangeType.PutThumb:
      return [[SQL.putThumb, [name(change.blob), bytes(change.bytes)]]];
    case ChangeType.PutSpeech:
      return [[SQL.putSpeech, [name(change.blob), ...speechRow(change.speech ?? fail('speech'))]]];
    case ChangeType.ClearSpeech:
      return [[SQL.clearSpeech, []]];
    case ChangeType.CopySpeech:
      return [[SQL.copySpeech, [name(change.to), name(change.from)]]];
    case ChangeType.PutMapPiece:
      return [[SQL.putMapPiece, [name(change.id), bytes(change.bytes)]]];
    case ChangeType.DeleteMapPieces:
      return list<string>(change.ids).map(piece => [SQL.deleteMapPiece, [name(piece)]]);
    case ChangeType.ClearMap:
      return [[SQL.clearMap, []]];
    default:
      return fail('change');
  }
};

// Every change checked first, then all of them in one transaction: all happen, or none.
const write = async (steps: [string, SqlValue[]][]) => {
  const prepared = new Map<string, ReturnType<Database['prepare']>>();

  (db ?? fail('state: not open')).transaction((tx) => {
    try {
      steps.forEach(([sql, values]) => {
        let statement = prepared.get(sql);

        if (!statement) {
          statement = tx.prepare(sql);
          prepared.set(sql, statement);
        }

        // SQLite refuses a bind on a statement with nothing to bind (the DELETEs of a whole table).
        if (values.length) {
          statement.bind(values);
        }

        statement.stepReset();
      });
    } finally {
      prepared.forEach(statement => statement.finalize());
    }
  });
  await save();

  return null;
};

const change = async (changes: Change[]) => {
  const steps = changes.flatMap(statements);

  return write(changes.some(({ type }) => type === ChangeType.DeleteChat)
    ? [[SQL.markWords, []], ...steps, [SQL.rewriteWords, []], [SQL.wipeWords, []]]
    : steps);
};

const messageRows = (sql: string, bind: SqlValue[]): MessageRow[] => rows(sql, bind)
  .map(([message, pos, at, shelves, data, speech]): MessageRow => ({
    id: String(message),
    pos: Number(pos),
    at: Number(at),
    shelves: Number(shelves),
    data: String(data),
    ...(speech === null ? {} : { speech: String(speech) }),
  }));

const firstColumn = (sql: string, bind: SqlValue[] = []) => rows(sql, bind).map(([value]) => String(value));

let queue: Promise<unknown> = Promise.resolve();

// One thing at a time, in the order they were asked for: an open finishes before the writes after it start.
const inTurn = <T>(job: () => T | Promise<T>): Promise<T> => {
  const turn = queue.then(job);

  queue = turn.catch(() => undefined);

  return turn;
};

// The searches somebody waits for, by the numbers of their requests.
const searches = new Set<number>();

// The question a search is reading and the last message it read, kept open for its next piece: asking again takes as
// long as finding the first. Only while nothing else runs: whatever does ends it first, and the search asks again.
let reading: { match: string; last: number | null; statement: Statement } | null = null;

const endReading = () => {
  reading?.statement.finalize();
  reading = null;
};

// The next `most` messages with these words, from the newest numbered below `before` on.
const readOn = (match: string, before: number | null, most: number) => {
  if (reading?.match !== match || reading.last !== before) {
    endReading();

    const statement = (db ?? fail('state: not open')).prepare(SQL.withWords);

    reading = { match, last: before, statement };
    statement.bind([match, before ?? Number.MAX_SAFE_INTEGER]);
  }

  const { statement } = reading;
  const found: { num: number; chat: string; data: string; speech?: string }[] = [];

  try {
    while (found.length < most && statement.step()) {
      const [num, chat, data, speech] = statement.get([]);

      found.push({
        num: Number(num),
        chat: String(chat),
        data: String(data),
        ...(speech === null ? {} : { speech: String(speech) }),
      });
    }
  } catch (err) {
    endReading();
    throw err;
  }

  reading.last = found.at(-1)?.num ?? before;

  return found;
};

// Reads a piece at a time, each in its turn, so a long search holds nothing else up: whatever was asked for meanwhile
// goes first.
const searchAll = async (number: number, typed: string, scope: SearchScope, most: number): Promise<Found[]> => {
  const within = SCOPES[scopeOf(scope)];

  searches.add(number);

  try {
    return await nearestSaved(search(typed), scope, limit(most), {
      has: match => inTurn(() => rows(SQL.hasWords, [within(match)]).length > 0),
      read: async (match, before, size) => {
        if (before !== null) {
          await pause();
        }

        return inTurn(() => (searches.has(number) ? readOn(within(match), before, size) : null));
      },
    });
  } finally {
    searches.delete(number);
    endReading();
  }
};

const searchChat = (chat: string, typed: string, scope: SearchScope, most: number): string[] => {
  const pieces = askedPieces(search(typed));
  const match = SCOPES[scopeOf(scope)](searchMatch(pieces));

  return pieces.length ? firstColumn(SQL.searchChat, [name(chat), match, limit(most)]) : [];
};

const blobOf = (sql: string, bind: SqlValue[]): Uint8Array<ArrayBuffer> | null => {
  const value = rows(sql, bind)[0]?.[0];

  return value instanceof Uint8Array ? value as Uint8Array<ArrayBuffer> : null;
};

const handle = async (request: SqliteRequest): Promise<SqliteAnswer> => {
  switch (request.op) {
    case SqliteOp.Open:
      return open(request.key, request.place, request.fresh);
    case SqliteOp.Value: {
      const value = rows(SQL.value, [valueName(request.name)])[0]?.[0];

      return value === undefined ? null : String(value);
    }
    case SqliteOp.Chats:
      return firstColumn(SQL.chats);
    case SqliteOp.LastMessages:
      return messageRows(SQL.lastMessages, [name(request.chat), limit(request.limit)]).reverse();
    case SqliteOp.MessagesBefore:
      return messageRows(SQL.messagesBefore, [name(request.chat), place(request.pos), limit(request.limit)]).reverse();
    case SqliteOp.MessagesAfter:
      return request.pos === null
        ? messageRows(SQL.firstMessages, [name(request.chat), limit(request.limit)])
        : messageRows(SQL.messagesAfter, [name(request.chat), place(request.pos), limit(request.limit)]);
    case SqliteOp.ShelfBefore: {
      const chat = name(request.chat);
      const shelf = shelfOf(request.shelf);

      return (request.pos === null
        ? messageRows(SQL.shelfLast[shelf], [chat, limit(request.limit)])
        : messageRows(SQL.shelfBefore[shelf], [chat, place(request.pos), limit(request.limit)])).reverse();
    }
    case SqliteOp.ShelfAfter:
      return messageRows(
        SQL.shelfAfter[shelfOf(request.shelf)],
        [name(request.chat), request.pos === null ? null : place(request.pos), limit(request.limit)],
      );
    case SqliteOp.ShelfCount:
      return Number(rows(
        SQL.shelfCount[shelfOf(request.shelf)],
        [name(request.chat), place(request.after), request.before === null ? null : place(request.before)],
      )[0]?.[0] ?? 0);
    case SqliteOp.MessagesById: {
      const chat = name(request.chat);
      const ids = list<string>(request.ids);

      if (ids.length > MAX_READ_ROWS) {
        fail('ids');
      }

      return ids.flatMap(message => messageRows(SQL.messageById, [chat, id(message)]));
    }
    case SqliteOp.MessageFrom:
      return messageRows(SQL.messageFrom, [name(request.chat), time(request.at)])[0] ?? null;
    case SqliteOp.MessageCount:
      return Number(rows(SQL.messageCount, [name(request.chat)])[0]?.[0] ?? 0);
    case SqliteOp.ChatInfo:
      return rows(SQL.chatInfo).map(([chat, info]): ChatInfoRow => ({ chat: String(chat), data: String(info) }));
    case SqliteOp.Attachments:
      return rows(SQL.attachments).map(([chat, message, blob, saved]): SavedAttachment => ({
        chat: String(chat),
        message: String(message),
        blob: String(blob),
        hasMessage: Number(saved) === 1,
      }));
    case SqliteOp.Blobs:
      return rows(SQL.blobs).map(([blob, size, pieces, hash]): BlobRow => ({
        id: String(blob),
        size: Number(size),
        count: Number(pieces),
        hash: String(hash),
      }));
    case SqliteOp.Thumb:
      return blobOf(SQL.thumb, [name(request.blob)]);
    case SqliteOp.Speech: {
      const [found] = rows(SQL.speech, [name(request.blob)]);

      return found
        ? { state: Number(found[0]), language: String(found[1]), data: String(found[2]) } satisfies SpeechRow
        : null;
    }
    case SqliteOp.Unwritten: {
      const languages = list<string>(request.languages).slice(0, MAX_LANGUAGES).map(name);

      return rows(SQL.unwritten, [
        request.before === null ? Number.MAX_SAFE_INTEGER : time(request.before),
        JSON.stringify(languages),
        request.videos ? 1 : 0,
        limit(request.limit),
      ]).map(([num, chat, message]): UnwrittenRow => ({
        num: Number(num),
        chat: String(chat),
        id: String(message),
      }));
    }
    case SqliteOp.SpeechCounts:
      return rows(SQL.speechCounts).map(([state, language, video, total]): SpeechCount => ({
        state: state === null ? null : Number(state),
        language: String(language),
        video: Number(video) === 1,
        count: Number(total),
      }));
    case SqliteOp.SpeechLanguages:
      return Object.fromEntries((request.chat === null
        ? rows(SQL.speechLanguages)
        : rows(SQL.chatSpeechLanguages, [name(request.chat)])
      ).map(([language, total]) => [String(language), Number(total)]));
    case SqliteOp.MapPieceIds:
      return firstColumn(SQL.mapPieceIds);
    case SqliteOp.MapPiece:
      return blobOf(SQL.mapPiece, [name(request.id)]);
    case SqliteOp.SearchChat:
      return searchChat(request.chat, request.typed, request.scope, request.limit);
    case SqliteOp.Write:
      return change(list<Change>(request.changes));
    case SqliteOp.Close:
      searches.clear();
      close();

      return null;
    default:
      return fail('request');
  }
};

const scope = self as unknown as {
  postMessage: (reply: SqliteReply, transfer?: Transferable[]) => void;
  onmessage: ((event: MessageEvent<SqliteMessage>) => void) | null;
};

const reply = async (number: number, asked: Promise<SqliteAnswer>) => {
  try {
    const answer = await asked;

    scope.postMessage({ id: number, answer }, answer instanceof Uint8Array ? [answer.buffer] : []);
  } catch (err) {
    const failure: SqliteFailure = {
      error: String((err as Error)?.message ?? err),
      code: (err as Sqlite3Error)?.resultCode,
      trouble: err instanceof NotStarted ? err.trouble : undefined,
    };

    scope.postMessage({ id: number, ...failure });
  }
};

scope.onmessage = ({ data: { id: number, request } }) => {
  switch (request.op) {
    case SqliteOp.StopSearch:
      searches.delete(number);
      break;
    case SqliteOp.Search:
      void reply(number, searchAll(number, request.typed, request.scope, request.limit));
      break;
    default:
      void reply(number, inTurn(() => {
        endReading();

        return handle(request);
      }));
  }
};
