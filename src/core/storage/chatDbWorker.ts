// The saved chats' database, in a worker of its own: encrypted SQLite (SQLite3 Multiple Ciphers) in the browser's
// private file storage, through SQLite's "opfs-sahpool" files (no special server headers needed; one tab at a time,
// which claimTab ensures). It runs only the fixed statements below: what comes from the page is only ever bound as
// a value, never written into SQL, and is checked first. Where the browser gives no file storage (Safari's private
// windows), the database lives in memory for this tab.
import sqlite3InitModule, {
  type Database,
  type PoolUtil,
  type Sqlite3,
  type Sqlite3Error,
  type SqlValue,
} from '../../vendor/sqlite3mc/sqlite3.mjs';
import {
  CHAT_DB_FILE,
  CHAT_DB_OPEN_TRIES,
  CHAT_DB_POOL,
  CHAT_DB_POOL_FILES,
  CHAT_DB_RETRY_MS,
  CHAT_DB_SCHEMA,
} from './config.ts';
import {
  type ChatDbAnswer,
  type ChatDbMessage,
  ChatDbOp,
  type ChatDbReply,
  type ChatDbRequest,
  type ChatRow,
} from './chatDbTypes.ts';

const SQL = {
  // Named, so a library update with another default still opens the file.
  cipher: 'PRAGMA cipher = \'chacha20\'',
  // The key can't be bound in a PRAGMA: it is written in only after checking it is exactly 64 hex digits.
  key: (key: string) => `PRAGMA hexkey = '${key}'`,
  check: 'SELECT count(*) FROM sqlite_master',
  // One tab at a time (claimTab), so SQLite may keep the file to itself; the journal is emptied, not deleted.
  settings: 'PRAGMA locking_mode = EXCLUSIVE; PRAGMA journal_mode = TRUNCATE',
  schemaVersion: 'PRAGMA user_version',
  create: `CREATE TABLE messages (
      slot TEXT NOT NULL,
      id TEXT NOT NULL,
      pos REAL NOT NULL,
      at INTEGER NOT NULL,
      data TEXT NOT NULL,
      PRIMARY KEY (slot, id)
    ) WITHOUT ROWID;
    CREATE INDEX messages_order ON messages (slot, pos);
    PRAGMA user_version = ${CHAT_DB_SCHEMA}`,
  load: 'SELECT id, pos, at, data FROM messages WHERE slot = ? ORDER BY pos',
  upsert: `INSERT INTO messages (slot, id, pos, at, data) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (slot, id) DO UPDATE SET pos = excluded.pos, at = excluded.at, data = excluded.data`,
  delete: 'DELETE FROM messages WHERE slot = ? AND id = ?',
  deleteSlot: 'DELETE FROM messages WHERE slot = ?',
  // The slots to keep come as one JSON array, bound as a single value.
  keepSlots: 'DELETE FROM messages WHERE slot NOT IN (SELECT value FROM json_each(?))',
};

// SQLite's own code, under the name the build gives it (it would look for "sqlite3.wasm" next to this file).
const WASM_URL = new URL('../../vendor/sqlite3mc/sqlite3.wasm', import.meta.url).href;
const KEY = /^[0-9a-f]{64}$/;
// Slots are 12 base64 characters; message ids are short (nanoid, "p." and theirs, checked when they arrive).
const MAX_SLOT = 64;
const MAX_ID = 256;

let sqlite3: Sqlite3 | null = null;
// The file pool, or null where the browser has no file storage (then the database is in memory).
let pool: PoolUtil | null = null;
let db: Database | null = null;

const fail = (what: string): never => {
  throw new Error(`Saved chats: bad ${what}`);
};

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0
  && value.length <= max;

const checkSlot = (slot: unknown): string => (isText(slot, MAX_SLOT) ? slot : fail('slot'));

const checkRow = (row: ChatRow): SqlValue[] => {
  if (!isText(row?.id, MAX_ID) || !Number.isFinite(row.pos) || !Number.isSafeInteger(row.at)
    || typeof row.data !== 'string') {
    fail('row');
  }

  return [row.id, row.pos, row.at, row.data];
};

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// SQLite, and its file pool if the browser gives file storage. A tab closed a moment ago may still hold the files,
// so opening them is tried a few times.
const start = async (): Promise<Sqlite3> => {
  if (sqlite3) {
    return sqlite3;
  }

  const loaded = await sqlite3InitModule({
    locateFile: () => WASM_URL,
    print: () => undefined,
    printErr: (...args) => console.warn(...args),
  });

  // No file storage at all (Safari's private windows): nothing to try again.
  const noFiles = (err: unknown) => {
    console.warn('Saved chats: no file storage here, keeping them in memory', err);

    return false;
  };

  const files = await Promise.resolve().then(() => navigator.storage.getDirectory()).then(() => true, noFiles);

  for (let attempt = 1; files && attempt <= CHAT_DB_OPEN_TRIES && !pool; attempt += 1) {
    try {
      pool = await loaded.installOpfsSAHPoolVfs({ name: CHAT_DB_POOL, initialCapacity: CHAT_DB_POOL_FILES });
    } catch (err) {
      if (attempt === CHAT_DB_OPEN_TRIES) {
        console.warn('Saved chats: their files could not be opened, keeping them in memory', err);
      } else {
        await wait(CHAT_DB_RETRY_MS);
      }
    }
  }

  if (pool && loaded.capi.sqlite3mc_vfs_create(pool.vfsName, 0) !== 0) {
    throw new Error('Saved chats: encryption could not start');
  }

  sqlite3 = loaded;

  return loaded;
};

const close = () => {
  db?.close();
  db = null;
};

const open = async (key: string): Promise<ChatDbAnswer> => {
  if (!KEY.test(key)) {
    fail('key');
  }

  const loaded = await start();

  close();

  if (!pool) {
    db = new loaded.oo1.DB({ filename: ':memory:', flags: 'c' });
  } else {
    const opened = new loaded.oo1.DB({ filename: CHAT_DB_FILE, flags: 'c', vfs: `multipleciphers-${pool.vfsName}` });

    try {
      opened.exec(SQL.cipher);
      opened.exec(SQL.key(key));
      // The first read checks the key: a wrong one fails here (SQLITE_NOTADB).
      opened.exec(SQL.check);
      opened.exec(SQL.settings);
    } catch (err) {
      opened.close();
      throw err;
    }

    db = opened;
  }

  const version = db.exec({ sql: SQL.schemaVersion, rowMode: 'array', returnValue: 'resultRows' })[0]?.[0];

  if (version === 0) {
    db.transaction(tx => tx.exec(SQL.create));
  } else if (version !== CHAT_DB_SCHEMA) {
    close();
    throw new Error(`Saved chats: unknown layout ${String(version)}`);
  }

  return { persistent: pool !== null };
};

const opened = (): Database => db ?? fail('state: not open');

const load = (slot: string): ChatRow[] => opened()
  .exec({ sql: SQL.load, bind: [checkSlot(slot)], rowMode: 'array', returnValue: 'resultRows' })
  .map(([id, pos, at, data]) => ({ id: String(id), pos: Number(pos), at: Number(at), data: String(data) }));

// Deletes and writes rows of one chat, all or nothing.
const write = (slot: string, upserts: ChatRow[], deletes: string[]) => {
  const checked = checkSlot(slot);

  if (!Array.isArray(upserts) || !Array.isArray(deletes)) {
    fail('rows');
  }

  const rows = upserts.map(checkRow);
  const gone = deletes.map(id => (isText(id, MAX_ID) ? id : fail('id')));

  opened().transaction((tx) => {
    const remove = tx.prepare(SQL.delete);
    const upsert = tx.prepare(SQL.upsert);

    try {
      gone.forEach(id => remove.bind([checked, id]).stepReset());
      rows.forEach(row => upsert.bind([checked, ...row]).stepReset());
    } finally {
      remove.finalize();
      upsert.finalize();
    }
  });

  return null;
};

const keepSlots = (slots: string[]) => {
  if (!Array.isArray(slots)) {
    fail('slots');
  }

  opened().exec({ sql: SQL.keepSlots, bind: [JSON.stringify(slots.map(checkSlot))] });

  return null;
};

const wipe = async () => {
  close();
  await start();
  await pool?.wipeFiles();

  return null;
};

const handle = async (request: ChatDbRequest): Promise<ChatDbAnswer> => {
  switch (request.op) {
    case ChatDbOp.Open:
      return open(request.key);
    case ChatDbOp.Load:
      return load(request.slot);
    case ChatDbOp.Write:
      return write(request.slot, request.upserts, request.deletes);
    case ChatDbOp.DeleteSlot:
      opened().exec({ sql: SQL.deleteSlot, bind: [checkSlot(request.slot)] });

      return null;
    case ChatDbOp.KeepSlots:
      return keepSlots(request.slots);
    case ChatDbOp.Wipe:
      return wipe();
    default:
      return fail('request');
  }
};

const scope = self as unknown as {
  postMessage: (reply: ChatDbReply) => void;
  onmessage: ((event: MessageEvent<ChatDbMessage>) => void) | null;
};
let queue: Promise<unknown> = Promise.resolve();

// One request at a time, in order: an open finishes before the writes after it start.
scope.onmessage = ({ data: { id, request } }) => {
  queue = queue.then(async () => {
    try {
      scope.postMessage({ id, answer: await handle(request) });
    } catch (err) {
      const code = (err as Sqlite3Error)?.resultCode;

      scope.postMessage({ id, error: String((err as Error)?.message ?? err), ...(code === undefined ? {} : { code }) });
    }
  });
};
