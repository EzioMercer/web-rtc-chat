import { SHELVES } from '../chat/config.ts';
import type { Shelf } from '../chat/Shelf.ts';
import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { sealBytes } from '../crypto/sealBytes.ts';
import { unsealBytes } from '../crypto/unsealBytes.ts';
import { utf8 } from '../crypto/utf8.ts';
import { IDB_DATA_NAME, IDB_DATA_VERSION } from './config.ts';
import {
  type BlobRow,
  type Change,
  ChangeType,
  type Engine,
  type MessageRow,
  type ChatInfoRow,
  type SavedAttachment,
} from './engineTypes.ts';

// The stores of the database. Chats and messages are found by a keyed hash of their ids (a contact chooses the ids
// of their messages, so an id could carry words); content ids and map piece ids are our own random ones. Everything
// else, the real ids too, is encrypted with the data key, with where it is saved bound in, so nothing can be moved
// to another place.
const VALUES = 'values';
const MESSAGES = 'messages';
const ATTACHMENTS = 'attachments';
const BLOBS = 'blobs';
const MAP = 'map';
// Pictures' and videos' small pictures, each under its content's id.
const THUMBS = 'thumbs';
// Each chat's own record, under the chat's hash.
const CHAT_INFO = 'chatInfo';
const ALL = [VALUES, MESSAGES, ATTACHMENTS, BLOBS, MAP, CHAT_INFO, THUMBS];
// Where the hash key is kept, in the values store, encrypted with the data key (ValueName starts at 0).
const HASH_KEY = -1;

// The messages indexes: every message of a chat by its place, and those on each of its lists (see Shelf) by theirs.
const ORDER = 'order';
const LISTS = 'shelves';

// A message as saved: its place in plain (to read a chat in order), with a hash for each list it is on (of the list and
// the chat: it doesn't say which list it is); its ids, time and content encrypted.
type StoredRow = {
  chat: string;
  id: string;
  pos: number;
  shelves: [string, number][];
  box: Uint8Array<ArrayBuffer>;
};
type StoredAttachment = { chat: string; message: string; box: Uint8Array<ArrayBuffer> };
type StoredBlob = { id: string; box: Uint8Array<ArrayBuffer> };

// One step of a write, ready to run inside the transaction (everything encrypted beforehand: the transaction
// would end while it waits for encryption).
type Step = (stores: (name: string) => IDBObjectStore) => void;

const decoder = new TextDecoder();

const context = {
  value: (name: number) => utf8(`v\n${name}`),
  message: (chat: string, id: string) => utf8(`m\n${chat}\n${id}`),
  attachment: (chat: string, message: string) => utf8(`a\n${chat}\n${message}`),
  blob: (id: string) => utf8(`b\n${id}`),
  map: (id: string) => utf8(`p\n${id}`),
  chatInfo: (chat: string) => utf8(`i\n${chat}`),
  thumb: (blob: string) => utf8(`t\n${blob}`),
};

// Every key of a chat (or blob): [chat] sorts before [chat, anything], and [chat, []] after it (arrays sort after
// strings and numbers).
const under = (first: string) => IDBKeyRange.bound([first], [first, []]);

const done = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const openDb = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const request = indexedDB.open(IDB_DATA_NAME, IDB_DATA_VERSION);

  request.onupgradeneeded = () => {
    const db = request.result;

    db.createObjectStore(VALUES);

    const messages = db.createObjectStore(MESSAGES, { keyPath: ['chat', 'id'] });

    messages.createIndex(ORDER, ['chat', 'pos']);
    messages.createIndex(LISTS, 'shelves', { multiEntry: true });
    db.createObjectStore(ATTACHMENTS, { keyPath: ['chat', 'message'] });
    db.createObjectStore(BLOBS, { keyPath: 'id' });
    db.createObjectStore(MAP);
    db.createObjectStore(CHAT_INFO);
    db.createObjectStore(THUMBS);
  };
  request.onsuccess = () => {
    const db = request.result;

    // Deleting the database (a reset in another tab, or wipeIdb) waits for this connection: let it go.
    db.onversionchange = () => db.close();
    resolve(db);
  };
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('The saved data is held by another tab'));
});

// The key that hashes ids: random, made with the database, saved encrypted with the data key.
const hashKey = async (db: IDBDatabase, key: CryptoKey): Promise<CryptoKey> => {
  const tx = db.transaction(VALUES, 'readonly');
  const sealed = await done(tx.objectStore(VALUES).get(HASH_KEY)) as Uint8Array<ArrayBuffer> | undefined;
  const raw = sealed ? await unsealBytes(key, sealed, context.value(HASH_KEY)) : randomBytes(32);

  if (!sealed) {
    const stored = await sealBytes(key, raw, context.value(HASH_KEY));
    const write = db.transaction(VALUES, 'readwrite');

    write.objectStore(VALUES).put(stored, HASH_KEY);
    await new Promise((resolve, reject) => {
      write.oncomplete = resolve;
      write.onerror = () => reject(write.error);
    });
  }

  const imported = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

  raw.fill(0);

  return imported;
};

// Opens the IndexedDB engine, encrypting with `key` (the data key).
export const createIdbEngine = async (key: CryptoKey): Promise<Engine> => {
  const db = await openDb();
  const hmac = await hashKey(db, key);

  const hash = async (id: string) => bytesToB64(new Uint8Array(await crypto.subtle.sign('HMAC', hmac, utf8(id))));

  const read = async <T>(name: string, action: (stores: (name: string) => IDBObjectStore) => Promise<T>) => {
    const tx = db.transaction(name, 'readonly');

    return action(store => tx.objectStore(store));
  };

  const open = async (sealed: Uint8Array<ArrayBuffer>, where: Uint8Array<ArrayBuffer>) => decoder.decode(
    await unsealBytes(key, sealed, where),
  );

  // The first record of each first part of a store's [first, second] keys.
  const firsts = <T>(store: string): Promise<T[]> => new Promise((resolve, reject) => {
    const found: T[] = [];
    const request = db.transaction(store, 'readonly').objectStore(store).openCursor();

    request.onsuccess = () => {
      const cursor = request.result;

      if (!cursor) {
        resolve(found);

        return;
      }

      const first = (cursor.key as [string, unknown])[0];

      found.push(cursor.value as T);
      cursor.continue([first, []]);
    };
    request.onerror = () => reject(request.error);
  });

  // The real ids of a message or attachment saved as `box` under these hashes.
  const ids = async (box: Uint8Array<ArrayBuffer>, where: Uint8Array<ArrayBuffer>) => JSON.parse(
    await open(box, where),
  ) as string[];

  // A message row opened: null if it can't be (it is skipped).
  const openRow = async (row: StoredRow): Promise<MessageRow | null> => {
    try {
      const [, id, at, shelves, text] = JSON.parse(await open(row.box, context.message(row.chat, row.id))) as
        [string, string, number, number, string];

      return { id, pos: row.pos, at, shelves, data: text };
    } catch (err) {
      console.error('A saved message could not be read', err);

      return null;
    }
  };

  // Every place of a chat in the order index.
  const chatRange = async (chat: string) => {
    const hashed = await hash(chat);

    return IDBKeyRange.bound([hashed, -Infinity], [hashed, Infinity]);
  };

  // Up to `limit` message rows of an index in `range`, from its start ('next') or its end ('prev'), opened and given
  // back in the chat's order.
  const readRows = async (range: IDBKeyRange, direction: IDBCursorDirection, limit: number, index = ORDER) => {
    const stored = await new Promise<StoredRow[]>((resolve, reject) => {
      const found: StoredRow[] = [];
      const request = db.transaction(MESSAGES, 'readonly').objectStore(MESSAGES).index(index)
        .openCursor(range, direction);

      request.onsuccess = () => {
        const cursor = request.result;

        if (!cursor || found.length >= limit) {
          resolve(found);

          return;
        }

        found.push(cursor.value as StoredRow);
        cursor.continue();
      };
      request.onerror = () => reject(request.error);
    });
    const rows = (await Promise.all(stored.map(openRow))).filter((row): row is MessageRow => row !== null);

    return direction === 'prev' ? rows.reverse() : rows;
  };

  // The first place in `range` of the order index and its message's key, without opening anything.
  const firstKeyFrom = (range: IDBKeyRange) => new Promise<{ pos: number; id: IDBValidKey } | null>(
    (resolve, reject) => {
      const request = db.transaction(MESSAGES, 'readonly').objectStore(MESSAGES).index(ORDER).openKeyCursor(range);

      request.onsuccess = () => {
        const cursor = request.result;

        resolve(cursor ? { pos: (cursor.key as [string, number])[1], id: cursor.primaryKey } : null);
      };
      request.onerror = () => reject(request.error);
    },
  );

  // The hash one of a chat's lists is found by.
  const shelfHash = (chat: string, shelf: Shelf) => hash(`${shelf}\n${chat}`);

  const prepare = async (change: Change): Promise<Step[]> => {
    switch (change.type) {
      case ChangeType.SetValue: {
        const sealed = await sealBytes(key, utf8(change.value), context.value(change.name));

        return [stores => stores(VALUES).put(sealed, change.name)];
      }
      case ChangeType.PutMessages: {
        const chat = await hash(change.chat);
        const shelves = await Promise.all(SHELVES.map(shelf => shelfHash(change.chat, shelf)));
        const rows = await Promise.all(change.rows.map(async (row): Promise<StoredRow> => {
          const id = await hash(row.id);
          const plain = JSON.stringify([change.chat, row.id, row.at, row.shelves, row.data]);

          return {
            chat,
            id,
            pos: row.pos,
            shelves: SHELVES.flatMap((shelf, i): [string, number][] => (row.shelves & 1 << shelf
              ? [[shelves[i], row.pos]]
              : [])),
            box: await sealBytes(key, utf8(plain), context.message(chat, id)),
          };
        }));

        return [stores => rows.forEach(row => stores(MESSAGES).put(row))];
      }
      case ChangeType.DeleteMessages: {
        const chat = await hash(change.chat);
        const gone = await Promise.all(change.ids.map(hash));

        return [stores => gone.forEach(id => stores(MESSAGES).delete([chat, id]))];
      }
      case ChangeType.DeleteChat: {
        const chat = await hash(change.chat);

        return [(stores) => {
          stores(MESSAGES).delete(under(chat));
          stores(ATTACHMENTS).delete(under(chat));
          stores(CHAT_INFO).delete(chat);
        }];
      }
      case ChangeType.SetChatInfo: {
        const chat = await hash(change.chat);

        if (change.data === null) {
          return [stores => stores(CHAT_INFO).delete(chat)];
        }

        const sealed = await sealBytes(key, utf8(JSON.stringify([change.chat, change.data])), context.chatInfo(chat));

        return [stores => stores(CHAT_INFO).put(sealed, chat)];
      }
      case ChangeType.Attach: {
        const { chat, message, blob } = change.attachment;
        const hashed = await hash(chat);
        const id = await hash(message);
        const plain = utf8(JSON.stringify([chat, message, blob]));
        const stored: StoredAttachment = {
          chat: hashed,
          message: id,
          box: await sealBytes(key, plain, context.attachment(hashed, id)),
        };

        return [stores => stores(ATTACHMENTS).put(stored)];
      }
      case ChangeType.Detach: {
        const where = [await hash(change.chat), await hash(change.message)];

        return [stores => stores(ATTACHMENTS).delete(where)];
      }
      case ChangeType.PutBlob: {
        const { id, size, count, hash: fingerprint } = change.blob;
        const box = await sealBytes(key, utf8(JSON.stringify({ size, count, hash: fingerprint })), context.blob(id));
        const stored: StoredBlob = { id, box };

        return [stores => stores(BLOBS).put(stored)];
      }
      case ChangeType.DeleteBlob:
        return [(stores) => {
          stores(BLOBS).delete(change.id);
          stores(THUMBS).delete(change.id);
        }];
      case ChangeType.PutThumb: {
        const sealed = await sealBytes(key, change.bytes, context.thumb(change.blob));

        return [stores => stores(THUMBS).put(sealed, change.blob)];
      }
      case ChangeType.PutMapPiece: {
        const sealed = await sealBytes(key, change.bytes, context.map(change.id));

        return [stores => stores(MAP).put(sealed, change.id)];
      }
      case ChangeType.DeleteMapPieces:
        return [stores => change.ids.forEach(id => stores(MAP).delete(id))];
      case ChangeType.ClearMap:
        return [stores => stores(MAP).clear()];
      case ChangeType.ClearRows:
        return [(stores) => {
          // Every value but the hash key, which sorts before them.
          stores(VALUES).delete(IDBKeyRange.lowerBound(0));
          stores(MESSAGES).clear();
          stores(ATTACHMENTS).clear();
          stores(BLOBS).clear();
          stores(CHAT_INFO).clear();
          stores(THUMBS).clear();
        }];
      default:
        throw new Error('Unknown change');
    }
  };

  // Every chat's own record (see ChatInfoRow); one that can't be opened is skipped.
  const readChatInfo = async (): Promise<ChatInfoRow[]> => {
    const [chats, boxes] = await read(CHAT_INFO, stores => Promise.all([
      done(stores(CHAT_INFO).getAllKeys()),
      done(stores(CHAT_INFO).getAll()),
    ])) as [string[], Uint8Array<ArrayBuffer>[]];
    const rows = await Promise.all(chats.map(async (chat, i): Promise<ChatInfoRow | null> => {
      try {
        const [real, info] = JSON.parse(await open(boxes[i], context.chatInfo(chat))) as [string, string];

        return { chat: real, data: info };
      } catch (err) {
        console.error('A saved chat record could not be read', err);

        return null;
      }
    }));

    return rows.filter((row): row is ChatInfoRow => row !== null);
  };

  // Runs every step in one transaction: all of them happen, or none.
  const commit = (names: string[], steps: Step[]): Promise<void> => new Promise((resolve, reject) => {
    const tx = db.transaction(names, 'readwrite');

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Saving was cancelled.'));

    try {
      steps.forEach(step => step(name => tx.objectStore(name)));
    } catch (err) {
      tx.abort();
      reject(err);
    }
  });

  return {
    value: name => read(VALUES, async (stores) => {
      const sealed = await done(stores(VALUES).get(name)) as Uint8Array<ArrayBuffer> | undefined;

      return sealed ? open(sealed, context.value(name)) : null;
    }),
    chats: async () => {
      const fromMessages = (await firsts<StoredRow>(MESSAGES))
        .map(async row => (await ids(row.box, context.message(row.chat, row.id)))[0]);
      const fromAttachments = (await firsts<StoredAttachment>(ATTACHMENTS))
        .map(async row => (await ids(row.box, context.attachment(row.chat, row.message)))[0]);

      const fromInfo = (await readChatInfo()).map(row => row.chat);

      return [...new Set([...await Promise.all([...fromMessages, ...fromAttachments]), ...fromInfo])];
    },
    lastMessages: async (chat, limit) => readRows(await chatRange(chat), 'prev', limit),
    messagesBefore: async (chat, pos, limit) => {
      const hashed = await hash(chat);

      return readRows(IDBKeyRange.bound([hashed, -Infinity], [hashed, pos], false, true), 'prev', limit);
    },
    messagesAfter: async (chat, pos, limit) => {
      const hashed = await hash(chat);
      const range = pos === null ? await chatRange(chat) : IDBKeyRange.bound([hashed, pos], [hashed, Infinity], true);

      return readRows(range, 'next', limit);
    },
    shelfBefore: async (chat, shelf, pos, limit) => {
      const hashed = await shelfHash(chat, shelf);
      const range = IDBKeyRange.bound([hashed, -Infinity], [hashed, pos ?? Infinity], false, true);

      return readRows(range, 'prev', limit, LISTS);
    },
    shelfAfter: async (chat, shelf, pos, limit) => {
      const hashed = await shelfHash(chat, shelf);
      const range = IDBKeyRange.bound([hashed, pos ?? -Infinity], [hashed, Infinity], true);

      return readRows(range, 'next', limit, LISTS);
    },
    shelfCount: async (chat, shelf, after, before) => {
      const hashed = await shelfHash(chat, shelf);
      const end = before ?? Infinity;

      // Nothing between a place and one that isn't after it: such a range is an error.
      if (end <= after) {
        return 0;
      }

      const range = IDBKeyRange.bound([hashed, after], [hashed, end], true, true);

      return read(MESSAGES, stores => done(stores(MESSAGES).index(LISTS).count(range)));
    },
    messagesById: async (chat, ids) => {
      const hashed = await hash(chat);
      const keys = await Promise.all(ids.map(async id => [hashed, await hash(id)]));
      const stored = await read(MESSAGES, stores => Promise.all(keys.map(key => done(stores(MESSAGES).get(key)))));
      const rows = await Promise.all((stored as (StoredRow | undefined)[])
        .map(row => (row ? openRow(row) : Promise.resolve(null))));

      return rows.filter((row): row is MessageRow => row !== null);
    },
    messageFrom: async (chat, at) => {
      const hashed = await hash(chat);
      const whole = await chatRange(chat);
      const first = (await readRows(whole, 'next', 1))[0];
      const last = (await readRows(whole, 'prev', 1))[0];

      if (!first || !last || last.at < at) {
        return null;
      }

      if (first.at >= at) {
        return first;
      }

      // The times are sealed, but the places are not, and a chat is kept in time order: halving the places between a
      // message before `at` (lo) and one at or after it (found, at hi) needs one opened message per step. A stretch
      // with no message in it is halved by its places alone.
      let lo = first.pos;
      let hi = last.pos;
      let found = last;

      for (;;) {
        const mid = lo + (hi - lo) / 2;

        if (!(mid > lo && mid < hi)) {
          return found;
        }

        const key = await firstKeyFrom(IDBKeyRange.bound([hashed, mid], [hashed, hi], false, true));

        if (!key) {
          // Nothing in [mid, hi): is there anything between lo and mid?
          if (!await firstKeyFrom(IDBKeyRange.bound([hashed, lo], [hashed, mid], true, true))) {
            return found;
          }

          hi = mid;
          continue;
        }

        const row = await read(MESSAGES, stores => done(stores(MESSAGES).get(key.id))) as StoredRow | undefined;
        const opened = row ? await openRow(row) : null;

        // One that can't be opened is passed over as if it were older.
        if (opened && opened.at >= at) {
          found = opened;
          hi = key.pos;
        } else {
          lo = key.pos;
        }
      }
    },
    messageCount: async (chat) => {
      const range = await chatRange(chat);

      return read(MESSAGES, stores => done(stores(MESSAGES).index(ORDER).count(range)));
    },
    chatInfo: readChatInfo,
    attachments: async () => {
      const stored = await read(ATTACHMENTS, stores => done(stores(ATTACHMENTS).getAll())) as StoredAttachment[];
      // A message's row is under the same hashes as its attachment.
      const saved = await read(MESSAGES, stores => Promise.all(stored.map(row => done(
        stores(MESSAGES).count([row.chat, row.message]),
      ))));
      const rows = await Promise.all(stored.map(async (row, i): Promise<SavedAttachment | null> => {
        try {
          const [chat, message, blob] = await ids(row.box, context.attachment(row.chat, row.message));

          return { chat, message, blob, hasMessage: saved[i] > 0 };
        } catch {
          return null;
        }
      }));

      return rows.filter((row): row is SavedAttachment => row !== null);
    },
    blobs: async () => {
      const stored = await read(BLOBS, stores => done(stores(BLOBS).getAll())) as StoredBlob[];
      const rows = await Promise.all(stored.map(async ({ id, box }): Promise<BlobRow | null> => {
        try {
          const { size, count, hash: fingerprint } = JSON.parse(await open(box, context.blob(id))) as
            Omit<BlobRow, 'id'>;

          return { id, size, count, hash: fingerprint };
        } catch {
          return null;
        }
      }));

      return rows.filter((row): row is BlobRow => row !== null);
    },
    thumb: async (blob) => {
      const sealed = await read(THUMBS, stores => done(stores(THUMBS).get(blob))) as
        Uint8Array<ArrayBuffer> | undefined;

      return sealed ? new Uint8Array(await unsealBytes(key, sealed, context.thumb(blob))) : null;
    },
    mapPieceIds: async () => (await read(MAP, stores => done(stores(MAP).getAllKeys()))).map(String),
    mapPiece: async (id) => {
      const sealed = await read(MAP, stores => done(stores(MAP).get(id))) as Uint8Array<ArrayBuffer> | undefined;

      return sealed ? new Uint8Array(await unsealBytes(key, sealed, context.map(id))) : null;
    },
    write: async (changes) => {
      if (!changes.length) {
        return;
      }

      const steps: Step[] = [];

      for (const change of changes) {
        steps.push(...await prepare(change));
      }

      await commit(ALL, steps);
    },
    close: () => db.close(),
  };
};
