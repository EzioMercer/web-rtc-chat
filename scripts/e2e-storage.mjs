// The saved data (see core/storage/data): SQLite in Chromium, Firefox and WebKit, IndexedDB where SQLite can't run
// (WebAssembly off, as in Apple's Lockdown Mode: Chromium's --jitless; SQLite not downloaded; WebKit's private window).
// Messages, ids, chats and a contact's name shaped like SQL and HTML attacks are saved, shown as plain text and come
// back the same after a reload; deleting one leaves the rest. The places that keep a chat in order
// (planMessageWrites). The SQLite worker refuses bad requests without writing anything; NULs and SQL inside ids and
// chats are kept as values. Nothing readable is on disk or in IndexedDB, and kv keeps only what unlock needs. A key
// that doesn't open the file, or SQLite not loading, stops the unlock with a note, and the data is back once it
// loads. A temporary identity never starts either engine. A file made by an older SQLite version still opens. Data
// saved in IndexedDB moves to SQLite once it loads: Cancel and a closed tab stop it, the next unlock goes on.
//   npm run e2e -- storage
// MAKE_FIXTURE=1 writes the old version's file anew (only when the SQLite in src/vendor is the version the file is
// named after).
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { APP_URL, ORIGIN } from './lib/address.mjs';
import { pause } from './lib/pause.mjs';
import { runParts } from './lib/runParts.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const ENGINES = { chromium, firefox, webkit };
// No WebAssembly (and no JIT), as in Apple's Lockdown Mode.
const NO_WASM = { args: ['--js-flags=--jitless'] };
const SQLITE = 1;
const INDEXED_DB = 0;
const NOT_OPENED = 'Saved data couldn\'t be opened on this device. Reload the app to try again.';

// A database saved by an older SQLite3 Multiple Ciphers, with the app's encryption settings.
const FIXTURE = new URL('./fixtures/sqlite3mc-2.7.1.db', import.meta.url);
const FIXTURE_KEY = '0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c4b5a69788796a5b4c3d2e1f0';
const FIXTURE_TEXT = 'saved by SQLite3 Multiple Ciphers 2.7.1';

const { check, fail, note, section } = report;

// Texts that would break a query built by gluing strings, or a page that writes HTML.
const NASTY = [
  '\'); DROP TABLE messages; --',
  'Robert\'); DELETE FROM messages WHERE (\'1\' = \'1',
  '" OR 1=1 --',
  'x\'; PRAGMA hexkey = \'00\'; --',
  '%_\\ [] ^ $ * ? {} | ~ ` ;',
  'nul\u0000inside',
  '<img src=x onerror="window.__xss = 1">',
  '<script>window.__xss = 2</script>',
  'javascript:window.__xss = 3',
  '😀 👨‍👩‍👧 مرحبا שלום ‮reversed',
  'long '.repeat(40000),
];

// Ours may be any string the app makes; these would collide if a NUL cut them short, or break glued SQL.
const OUR_IDS = ['o\'); DROP TABLE messages; --', 'o\u0000a', 'o\u0000b', 'o" OR "1"="1', 'o%'];
const NAME = '<b>Eve</b>\'); DROP TABLE messages; --';
// Text that must never be readable in the files on disk or in IndexedDB.
const SECRETS = [
  'DROP TABLE',
  'Robert',
  'window.__xss',
  'long long long',
  'SQLite format 3',
  'CREATE TABLE',
  // Not "Eve" alone: three letters turn up by chance in megabytes of encrypted bytes.
  '<b>Eve</b>',
];
// What kv may keep: only what is needed before unlock.
const PLAIN_KEYS = ['clock', 'dbkey', 'deviceKey', 'language', 'languages', 'meta', 'store'];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const start = async (page, protection = 'No protection') => {
  await page.goto(APP_URL);
  await page.getByText(protection, { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor({ timeout: 60000 });
};

const unlocked = page => page.getByRole('button', { name: 'Settings' }).waitFor({ timeout: 60000 });

const kvOf = page => page.evaluate(async () => {
  const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');

  return { store: await kv.get('store'), keys: await kv.keys('') };
});

// A contact and its chat, put straight into the store: theirs at odd places, ours (with OUR_IDS) at even ones.
const seed = page => page.evaluate(async ({ nasty, ourIds, name }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

  const random = n => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n))))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const id = random(12);
  const key = await newContactKey();
  let ours = 0;

  contactKeys.set(id, key);
  store.dispatch(contactAdded({
    id,
    name,
    favourite: false,
    blocked: false,
    archived: false,
    verified: true,
    safety: 'test',
    identity: random(33),
    myKey: key.publicKey,
    secrets: [random(32)],
    sendSecret: random(32),
    lastConnected: null,
  }));
  nasty.forEach((text, i) => {
    if (i % 2) {
      store.dispatch(chat.peerTextReceived({ key: id, id: `p.${random(8)}`, text, at: Date.now() }));
    } else {
      store.dispatch(chat.messageQueued({ key: id, id: ourIds[ours] ?? random(10), text }));
      ours += 1;
    }
  });
  await historySaver.flush();
  // The contact list is saved by a listener a moment after it changes.
  await new Promise(resolve => setTimeout(resolve, 500));

  return id;
}, { nasty: NASTY, ourIds: OUR_IDS, name: NAME });

// The chat as the store has it.
const chatOf = (page, key) => page.evaluate(async (key) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return (store.getState().chat[key]?.messages ?? []).map(m => ({ id: m.id, text: m.text, notice: m.notice }));
}, key);

// The chat's rows, read from the saved data itself.
const rowsOf = (page, key) => page.evaluate(async (key) => {
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');

  const rows = [];

  for (let page = await data.messagesAfter(key, null, 100); page.length;) {
    rows.push(...page);
    page = page.length < 100 ? [] : await data.messagesAfter(key, page[page.length - 1].pos, 100);
  }

  return rows.map(row => ({ id: row.id, text: JSON.parse(row.data).text }));
}, key);

// A chat read in pages: a long chat written straight into the saved data, then every read (the last page, before and
// after a place, by id, the first message at or after a time, the count) against what was written. The places are
// uneven (some put in between others), and the times rise; a second chat has a few out of order (`late`).
const pageChecks = page => page.evaluate(async () => {
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const results = [];

  const check = (pass, what) => results.push({ pass, what });

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const ids = rows => rows.map(row => row.id);

  const chat = 'pages';
  const late = 'pages-late';
  const count = 3000;
  const start = Date.UTC(2025, 0, 1);
  // Rows in order: a place each (most whole, some between two), a time each (minutes apart, some hours).
  const rows = [];
  let pos = 0;
  let at = start;

  for (let i = 0; i < count; i += 1) {
    pos += i % 7 === 3 ? 0.5 : 1;
    at += i % 50 === 0 ? 5 * 3600000 : (i % 3) * 60000;

    const data = JSON.stringify({ kind: 0, id: `m${i}`, from: 'peer', text: `t${i}`, at });

    // On the lists (a bit each): a few pictures close together, some files, links now and then, one voice message.
    const shelves = (i % 500 < 60 ? 1 : 0) | (i % 40 === 7 ? 2 : 0) | (i === 1200 ? 4 : 0) | (i % 11 === 0 ? 8 : 0);

    rows.push({ id: `m${i}`, pos, at, shelves, data });
  }

  // The same, with a few earlier than the ones before them.
  const lateRows = rows.map((row, i) => (i % 97 === 5 ? { ...row, at: row.at - 20 * 60000 } : row));

  for (let i = 0; i < count; i += 500) {
    await data.write([
      { type: 1, chat, rows: rows.slice(i, i + 500) },
      { type: 1, chat: late, rows: lateRows.slice(i, i + 500) },
    ]);
  }

  check(await data.messageCount(chat) === count, `counted (${count})`);
  check(await data.messageCount('nobody') === 0, 'an empty chat counts none');
  check(same(ids(await data.lastMessages(chat, 50)), ids(rows.slice(-50))), 'the last page');
  check(same(await data.lastMessages(chat, 50), rows.slice(-50)), 'rows read back as written');
  check(same(ids(await data.lastMessages(chat, 5000)), ids(rows)), 'a page longer than the chat: all of it');

  for (const i of [0, 1, 49, 50, 777, 1500, 2999]) {
    const before = await data.messagesBefore(chat, rows[i].pos, 50);
    const after = await data.messagesAfter(chat, rows[i].pos, 50);

    check(same(ids(before), ids(rows.slice(Math.max(0, i - 50), i))), `50 before message ${i}`);
    check(same(ids(after), ids(rows.slice(i + 1, i + 51))), `50 after message ${i}`);
  }

  check(same(ids(await data.messagesAfter(chat, null, 30)), ids(rows.slice(0, 30))), 'the first page');

  const early = rows.filter(row => row.pos < 3.25);

  check(same(ids(await data.messagesBefore(chat, 3.25, 10)), ids(early)), 'before a place between two');

  const found = await data.messagesById(chat, ['m10', 'nothing', 'm2500', 'm10x']);

  check(same(ids(found).sort(), ['m10', 'm2500']), 'by id: only those saved');
  check(same(await data.messagesById(chat, []), []), 'by no ids: none');

  // Each list, page by page from its end: exactly the messages on it, in order.
  for (const [shelf, name] of ['pictures', 'files', 'voice', 'links'].entries()) {
    const on = rows.filter(row => row.shelves & 1 << shelf);
    const read = [];
    let pages = 0;

    for (let page = await data.shelfBefore(chat, shelf, null, 50); page.length; pages += 1) {
      read.unshift(...page);
      page = page.length < 50 ? [] : await data.shelfBefore(chat, shelf, page[0].pos, 50);
    }

    check(on.length > 0 && same(read, on), `the ${name}, page by page (${read.length} in ${pages})`);

    const onward = [];

    for (let page = await data.shelfAfter(chat, shelf, null, 50); page.length;) {
      onward.push(...page);
      page = page.length < 50 ? [] : await data.shelfAfter(chat, shelf, page.at(-1).pos, 50);
    }

    check(same(onward, on), `the ${name} from the first on (${onward.length})`);

    const [low, high] = [on[Math.floor(on.length / 4)], on[Math.floor(on.length / 2)]];
    const counts = [
      await data.shelfCount(chat, shelf, low.pos, high.pos),
      await data.shelfCount(chat, shelf, high.pos, null),
      await data.shelfCount(chat, shelf, high.pos, high.pos),
    ];

    check(
      same(counts, [Math.max(0, on.indexOf(high) - on.indexOf(low) - 1), on.length - on.indexOf(high) - 1, 0]),
      `how many of the ${name} are between two (${counts})`,
    );
  }

  check(same(await data.shelfBefore('nobody', 0, null, 50), []), 'no pictures in an empty chat');

  // A message changed is on its new lists only, and one deleted on none.
  await data.write([
    { type: 1, chat, rows: [{ ...rows[1200], shelves: 0 }] },
    { type: 1, chat, rows: [{ ...rows[1201], shelves: 4 }] },
    { type: 2, chat, ids: ['m2999'] },
  ]);
  check(same(ids(await data.shelfBefore(chat, 2, null, 50)), ['m1201']), 'one that changed moves to its new list');
  await data.write([{ type: 1, chat, rows: [rows[1200], rows[1201], rows[2999]] }]);

  // Small pictures: read back, changed, and gone with their content.
  const thumb = async id => new TextDecoder().decode(await data.thumb(id) ?? new Uint8Array());

  const small = text => new TextEncoder().encode(text);

  await data.write([
    { type: 6, blob: { id: 'thumbed', size: 1, count: 1, hash: 'ab'.repeat(32) } },
    { type: 13, blob: 'thumbed', bytes: small('small') },
  ]);
  check(await thumb('thumbed') === 'small', 'a small picture read back');
  await data.write([{ type: 13, blob: 'thumbed', bytes: small('smaller') }]);
  check(await thumb('thumbed') === 'smaller', 'made again: the new one');
  await data.write([{ type: 7, id: 'thumbed' }]);
  check(await data.thumb('thumbed') === null, 'deleted with its content');

  let wrong = 0;
  let lateWrong = 0;
  let tries = 0;

  for (let t = start - 3600000; t < at + 3600000; t += 1234567) {
    const got = await data.messageFrom(chat, t);
    const expected = rows.find(row => row.at >= t);

    tries += 1;

    if ((got?.id ?? null) !== (expected?.id ?? null)) {
      wrong += 1;
    }

    // With some out of order (the app keeps a chat in time order, but a clock can jump): still one at or after it.
    const lateGot = await data.messageFrom(late, t);
    const any = lateRows.some(row => row.at >= t);

    if (any ? !(lateGot && lateGot.at >= t) : lateGot !== null) {
      lateWrong += 1;
    }
  }

  check(wrong === 0, `the first message at or after a time (${tries - wrong} of ${tries})`);
  check(lateWrong === 0, `the same with times out of order (${tries - lateWrong} of ${tries})`);
  check(await data.messageFrom(chat, rows[1234].at) !== null
    && (await data.messageFrom(chat, rows[1234].at)).at === rows[1234].at, 'at exactly a message\'s time');
  check(await data.messageFrom('nobody', 0) === null, 'nothing in an empty chat');

  // An attachment whose message is saved, and one whose isn't (the tab closed before the message was written).
  await data.write([
    { type: 4, attachment: { chat, message: 'm5', blob: 'pagesblob' } },
    { type: 4, attachment: { chat, message: 'gone', blob: 'pagesblob' } },
  ]);

  const attachments = (await data.attachments()).filter(row => row.blob === 'pagesblob');

  check(attachments.find(row => row.message === 'm5')?.hasMessage === true, 'an attachment with its message');
  check(attachments.find(row => row.message === 'gone')?.hasMessage === false, 'an attachment without one');

  await data.write([
    { type: 3, chat },
    { type: 3, chat: late },
  ]);
  check(await data.messageCount(chat) === 0, 'deleted again');

  return results;
});

// Every file in the origin's private file storage, and every record of the app's IndexedDB databases, read once
// the app has left the page (so its worker let the files go).
const savedOnDevice = async (page) => {
  await page.goto(`${APP_URL}favicon.svg`);

  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      return await page.evaluate(async () => {
        const files = [];
        const records = [];

        const text = (value) => {
          if (value instanceof Uint8Array || value instanceof ArrayBuffer) {
            return new TextDecoder('latin1').decode(value);
          }

          return JSON.stringify(value, (_, v) => (v instanceof Uint8Array ? new TextDecoder('latin1').decode(v) : v));
        };

        const walk = async (dir, path) => {
          for await (const [name, handle] of dir.entries()) {
            if (handle.kind === 'directory') {
              await walk(handle, `${path}${name}/`);
            } else {
              const bytes = new Uint8Array(await (await handle.getFile()).arrayBuffer());

              files.push({ path: `${path}${name}`, size: bytes.length, text: text(bytes) });
            }
          }
        };

        // No file storage at all (a private window): nothing there.
        const root = await navigator.storage.getDirectory().catch(() => null);

        if (root) {
          await walk(root, '/');
        }

        for (const name of ['web-rtc-chat', 'web-rtc-chat-data']) {
          const db = await new Promise((resolve) => {
            const request = indexedDB.open(name);

            request.onupgradeneeded = () => request.transaction.abort();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
          });

          for (const store of db ? [...db.objectStoreNames] : []) {
            const all = await new Promise((resolve) => {
              const tx = db.transaction(store, 'readonly');
              const values = tx.objectStore(store).getAll();
              const keys = tx.objectStore(store).getAllKeys();

              tx.oncomplete = () => resolve(values.result.map((value, i) => ({ key: keys.result[i], value })));
            });

            all.forEach(({ key, value }) => records.push({ db: name, store, key: text(key), text: text(value) }));
          }

          db?.close();
        }

        return { files, records };
      });
    } catch {
      await pause(250);
    }
  }

  return null;
};

// planMessageWrites on its own, and writeMessages' places (they only grow: messages join a chat at its end) written to
// and read back from a scratch chat.
const planChecks = page => page.evaluate(async () => {
  const { planMessageWrites } = await import('/web-rtc-chat/src/core/history/planMessageWrites.ts');
  const { writeMessages } = await import('/web-rtc-chat/src/core/history/writeMessages.ts');
  const { positions } = await import('/web-rtc-chat/src/core/history/positions.ts');
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const results = [];

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const ok = (pass, what) => results.push({ pass: Boolean(pass), what });

  const text = (id, at = 1) => ({ kind: 0, id, from: 'me', text: id, at, status: 2 });

  const chat = 'plan-scratch';
  let before = { messages: [], waiting: [], unread: undefined, gaps: [] };
  let known = new Map();

  // Saves `now` as the app does, and says what was planned.
  const apply = async (now) => {
    const plan = planMessageWrites(known, now, positions.get(chat) ?? new Map());
    const snapshot = { messages: now, waiting: [], unread: undefined, gaps: [] };

    await writeMessages(chat, before, known, snapshot);
    before = snapshot;
    known = new Map(now.map(message => [message.id, message]));

    return plan;
  };

  const readBack = async () => (await data.lastMessages(chat, 5000)).map(row => row.id);

  const place = id => positions.get(chat)?.get(id);

  const first = Array.from({ length: 10 }, (_, i) => text(`m${i}`));
  let plan = await apply(first);

  ok(plan.upserts.length === 10 && plan.deletes.length === 0, 'a new chat writes every message once');
  plan = await apply([...first]);
  ok(plan.upserts.length === 0 && plan.deletes.length === 0, 'nothing changed: nothing written');

  // Very many joining at the end, one at a time: each writes only itself, with the next place.
  let list = first;
  let alone = 0;

  for (let i = 0; i < 1500; i += 1) {
    list = [...list, text(`s${i}`)];
    plan = await apply(list);
    alone += plan.upserts.length === 1 && plan.upserts[0].id === `s${i}` ? 1 : 0;
  }

  ok(alone === 1500, `1500 joining at the end: each writes only itself (${alone})`);
  ok(place('s1499') === 1510, `their places only grow, one by one (the last: ${place('s1499')})`);
  ok(same(await readBack(), list.map(m => m.id)), 'and the order read back is right');

  // One moved to the end (Send again): only it is written, after the last.
  const moved = [...list.filter(m => m.id !== 'm3'), list[3]];

  plan = await apply(moved);
  ok(plan.upserts.length === 1 && plan.upserts[0].id === 'm3' && plan.upserts[0].pos === 1511, 'one moved to the end');
  ok(same(await readBack(), moved.map(m => m.id)), 'moved order read back');

  // The last one deleted, then a new one: it comes after the last one left.
  const dropped = moved.slice(0, -1);

  plan = await apply(dropped);
  ok(plan.deletes.length === 1 && plan.deletes[0] === 'm3' && plan.upserts.length === 0, 'the last one deleted');
  plan = await apply([...dropped, text('after')]);
  ok(plan.upserts.length === 1 && plan.upserts[0].pos === 1511, 'a new one after it: the next place');
  list = [...dropped, text('after')];
  ok(same(await readBack(), list.map(m => m.id)), 'read back in order');

  // Two swapped (the app never does it, but it is kept right): the second and all after it move to the end.
  const swapped = [list[1], list[0], ...list.slice(2)];

  plan = await apply(swapped);
  ok(
    plan.upserts.length === swapped.length - 1,
    `two swapped at the start: all after the first move (${plan.upserts.length})`,
  );
  ok(same(await readBack(), swapped.map(m => m.id)), 'swapped order read back');

  const edited = swapped.map((m, i) => (i === 7 ? { ...m, text: 'edited' } : m));

  plan = await apply(edited);
  ok(plan.upserts.length === 1 && plan.upserts[0].id === edited[7].id, 'a changed message is written again');

  const shorter = edited.filter((_, i) => i % 3);

  plan = await apply(shorter);
  ok(plan.upserts.length === 0 && plan.deletes.length === edited.length - shorter.length, 'removed ones deleted');
  ok(same(await readBack(), shorter.map(m => m.id)), 'what is left read back');

  const errors = [];
  const log = console.error;

  console.error = (...args) => errors.push(args.join(' '));
  plan = planMessageWrites(new Map(), [text('d'), text('d')], new Map());
  console.error = log;
  ok(plan.upserts.length === 1 && errors.length === 1, 'the same id twice: written once, and said');

  plan = planMessageWrites(new Map(), [text('z', Number.NaN), text('y', 1.7)], new Map());
  ok(plan.upserts[0].at === 0 && plan.upserts[1].at === 1, 'a time that isn\'t a whole number is made one');

  await data.write([{ type: 3, chat }]);
  positions.delete(chat);

  return results;
});

// SQL-shaped values taken as plain values by either engine, and (SQLite) requests the worker must refuse.
const valueChecks = (page, { key, sqlite }) => page.evaluate(async ({ key, sqlite }) => {
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const results = [];

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const ok = (pass, what) => results.push({ pass: Boolean(pass), what });

  const refused = promise => promise.then(() => false, () => true);

  const count = async chat => (await data.lastMessages(chat, 5000)).length;

  const realRows = await count(key);

  const row = (id, extra = {}) => ({ id, pos: 1, at: 1, shelves: 0, data: '{}', ...extra });

  const put = (chat, rows) => ({ type: 1, chat, rows });

  const hash = 'ab'.repeat(32);

  if (sqlite) {
    const { sqliteEngine } = await import('/web-rtc-chat/src/core/storage/sqliteEngine.ts');

    for (const bad of ['\' OR 1=1 --', 'A'.repeat(64), 'a'.repeat(63), `${'a'.repeat(64)}'`, `${'a'.repeat(63)}\n`]) {
      ok(await refused(sqliteEngine.open(bad)), `a bad key refused: ${JSON.stringify(bad.slice(0, 12))}`);
    }

    ok(await count(key) === realRows, 'after the bad keys the data is still open and unchanged');

    const badWrites = [
      ['a chat too long', [put('x'.repeat(65), [row('a')])]],
      ['an empty chat', [put('', [row('a')])]],
      ['a chat that is no text', [put(5, [row('a')])]],
      ['an empty id', [put('bad', [row('')])]],
      ['an id too long', [put('bad', [row('x'.repeat(257))])]],
      ['a place that is no number', [put('bad', [row('a', { pos: Number.NaN })])]],
      ['an endless place', [put('bad', [row('a', { pos: Infinity })])]],
      ['a time with a fraction', [put('bad', [row('a', { at: 1.5 })])]],
      ['lists that are no number', [put('bad', [row('a', { shelves: '1); DROP TABLE messages; --' })])]],
      ['a small picture that is no bytes', [put('bad', [row('a')]), { type: 13, blob: 'b', bytes: 'x' }]],
      ['data that is no text', [put('bad', [row('a', { data: 5 })])]],
      ['a good row then a bad one', [put('bad', [row('a'), row('b', { pos: 'x' })])]],
      ['a good row and a bad delete', [put('bad', [row('a')]), { type: 2, chat: 'bad', ids: [7] }]],
      ['rows that are no list', [put('bad', 'rows')]],
      ['an unknown change', [put('bad', [row('a')]), { type: 99 }]],
      ['an unknown value', [put('bad', [row('a')]), { type: 0, name: 77, value: '1' }]],
      ['a value that is no text', [put('bad', [row('a')]), { type: 0, name: 4, value: {} }]],
      ['a file size below 0', [put('bad', [row('a')]), { type: 6, blob: { id: 'b', size: -1, count: 0, hash } }]],
      ['a fingerprint that is no hash', [
        put('bad', [row('a')]),
        { type: 6, blob: { id: 'b', size: 1, count: 1, hash: 'x'.repeat(64) } },
      ]],
      ['a map piece that is no bytes', [put('bad', [row('a')]), { type: 8, id: 'm', bytes: 'x' }]],
    ];

    for (const [what, changes] of badWrites) {
      ok(await refused(data.write(changes)), `refused: ${what}`);
    }

    ok(await count('bad') === 0, 'a refused write wrote nothing');
    ok(await refused(data.lastMessages('x'.repeat(65), 5000)), 'reading a bad chat refused');

    for (const bad of [4, -1, 0.5, '0', '0 OR 1=1', 'constructor', null]) {
      ok(await refused(data.shelfBefore(key, bad, null, 50)), `reading a list there isn't refused: ${bad}`);
      ok(await refused(data.shelfAfter(key, bad, null, 50)), `nor from its start: ${bad}`);
      ok(await refused(data.shelfCount(key, bad, 0, null)), `nor counting it: ${bad}`);
    }
  }

  const sneaky = '\' OR \'1\'=\'1';
  const sneakier = 'x\') OR 1=1 --';
  const sql = '\'); DROP TABLE messages; --';

  await data.write([put(sneaky, [row('a\u0000x', { data: sql }), row('a\u0000y', { pos: 2 })])]);
  await data.write([put(sneakier, [row(sql)])]);
  await data.write([put('plain', [row('a')])]);

  const nul = await data.lastMessages(sneaky, 5000);

  ok(same(nul.map(r => r.id), ['a\u0000x', 'a\u0000y']), 'ids with a NUL inside kept whole and apart');
  ok(nul[0].data === sql, 'SQL in the data kept as it is');
  ok(same((await data.lastMessages(sneakier, 5000)).map(r => r.id), [sql]), 'SQL as an id kept as it is');

  await data.write([{ type: 2, chat: sneaky, ids: ['a\u0000x'] }]);
  ok(
    same((await data.lastMessages(sneaky, 5000)).map(r => r.id), ['a\u0000y']),
    'deleting one id with a NUL leaves the other',
  );

  await data.write([{ type: 3, chat: sneaky }]);
  ok(await count(sneaky) === 0 && await count(sneakier) === 1 && await count('plain') === 1
    && await count(key) === realRows, 'deleting a chat shaped like SQL deletes only it');

  const chats = await data.chats();

  ok(chats.includes(sneakier) && chats.includes('plain') && !chats.includes(sneaky), 'the chats listed as saved');
  await data.write([{ type: 3, chat: sneakier }, { type: 3, chat: 'plain' }]);

  return results;
}, { key, sqlite });

// Opens (or, with no file, makes) a database with the app's version of SQLite and its encryption settings, in a file
// pool of its own.
const oldFile = (page, bytes) => page.evaluate(async ({ origin, bytes, key, text }) => {
  const config = await import('/web-rtc-chat/src/core/storage/config.ts');
  const source = `
    import init from '${origin}/web-rtc-chat/src/vendor/sqlite3mc/sqlite3.mjs';

    onmessage = async ({ data }) => {
      try {
        const sqlite3 = await init({ locateFile: () => '${origin}/web-rtc-chat/src/vendor/sqlite3mc/sqlite3.wasm' });
        const pool = await sqlite3.installOpfsSAHPoolVfs({ name: 'old-file-test' });

        await pool.wipeFiles();
        sqlite3.capi.sqlite3mc_vfs_create(pool.vfsName, 0);

        if (data.bytes) {
          await pool.importDb('/old.db', data.bytes);
        }

        const db = new sqlite3.oo1.DB({ filename: '/old.db', flags: 'c', vfs: 'multipleciphers-' + pool.vfsName });
        const read = sql => db.exec({ sql, rowMode: 'array', returnValue: 'resultRows' });

        data.setup.forEach(sql => db.exec(sql));

        const settings = data.check.every(([sql, want]) => Number(read(sql)[0]?.[0]) === want);

        db.exec("PRAGMA hexkey = '" + data.key + "'");

        if (!data.bytes) {
          db.exec('CREATE TABLE t (x TEXT)');
          db.exec({ sql: 'INSERT INTO t VALUES (?)', bind: [data.text] });
        }

        const rows = read('SELECT x FROM t').map(([x]) => x);

        db.close();

        const made = data.bytes ? null : await pool.exportFile('/old.db');

        await pool.wipeFiles();
        postMessage({ settings, rows, version: sqlite3.capi.sqlite3mc_version(), made });
      } catch (err) {
        postMessage({ error: String(err) });
      }
    };
  `;
  const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })), { type: 'module' });
  const answer = await new Promise((resolve) => {
    worker.onmessage = ({ data }) => resolve(data);
    worker.onerror = event => resolve({ error: event.message || 'worker error' });
    worker.postMessage({
      key,
      text,
      bytes: bytes ? new Uint8Array(bytes) : null,
      setup: config.SQLITE_CIPHER_SETUP,
      check: config.SQLITE_CIPHER_CHECK,
    });
  });

  worker.terminate();

  return { ...answer, made: answer.made ? [...answer.made] : null };
}, { origin: ORIGIN, bytes, key: FIXTURE_KEY, text: FIXTURE_TEXT });

const oldVersion = async (engine) => {
  const browser = await ENGINES[engine].launch();
  const context = await newContext(browser, {});
  const page = await context.newPage();

  await page.goto(APP_URL);
  await page.getByRole('button', { name: 'Create my identity' }).waitFor({ timeout: 30000 });

  if (process.env.MAKE_FIXTURE) {
    const made = await oldFile(page, null);

    if (made.error || !made.made) {
      fail(`[${engine}] the old version's file not made: ${made.error}`);
    } else {
      writeFileSync(FIXTURE, Buffer.from(made.made));
      note(`[${engine}] made ${FIXTURE.pathname} with ${made.version}`);
    }
  }

  const opened = await oldFile(page, [...readFileSync(FIXTURE)]);

  check(!opened.error && opened.settings, `[${engine}] the encryption settings take (${opened.error ?? 'ok'})`);
  check(same(opened.rows, [FIXTURE_TEXT]), `[${engine}] a file saved by SQLite3 Multiple Ciphers 2.7.1 opens with ${
    opened.version}`);
  await browser.close();
};

// One engine's whole run. `wasm` false: WebAssembly is off, so the data goes to IndexedDB.
const run = async (engine, { wasm = true } = {}) => {
  const label = wasm ? engine : `${engine}, no WebAssembly`;

  section(label);

  const browser = await ENGINES[engine].launch(wasm ? {} : NO_WASM);
  const context = await newContext(browser, { viewport: { width: 1000, height: 800 }, locale: 'en-GB' });
  const page = await context.newPage();
  const expected = wasm ? SQLITE : INDEXED_DB;

  page.on('pageerror', err => note(`[${label}] page error: ${err.message}`));

  await start(page);

  const kv = await kvOf(page);

  check(kv.store === expected, `[${label}] saved in ${wasm ? 'SQLite' : 'IndexedDB'} (${kv.store})`);

  const key = await seed(page);
  const saved = await chatOf(page, key);

  check(saved.length === NASTY.length, `[${label}] every message in the chat (${saved.length})`);
  check(same(await rowsOf(page, key), saved.map(({ id, text }) => ({ id, text }))), `[${label}] saved in order`);

  // Shown as text: the name and the messages, with nothing run.
  await page.getByText(NAME, { exact: true }).first().click();

  for (const text of NASTY.slice(0, 9).filter(t => !t.includes('\u0000'))) {
    if (!await page.getByText(text, { exact: true }).first().isVisible().catch(() => false)) {
      fail(`[${label}] shown as written: ${text}`);
    }
  }

  check(await page.evaluate(() => window.__xss) === undefined, `[${label}] nothing in them ran`);

  await page.reload();
  await unlocked(page);
  check(same(await chatOf(page, key), saved), `[${label}] the same after a reload`);
  check(await page.getByText(NAME, { exact: true }).first().isVisible(), `[${label}] the contact too`);

  // Deleting one of ours (a NUL in its id): only it goes, also after a reload.
  await page.evaluate(async ({ key, id }) => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
    const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

    store.dispatch(chat.messageDeleted({ key, id }));
    await historySaver.flush();
  }, { key, id: OUR_IDS[1] });
  await page.reload();
  await unlocked(page);

  const afterDelete = await chatOf(page, key);

  check(same(afterDelete, saved.filter(m => m.id !== OUR_IDS[1])), `[${label}] a deleted one stays deleted`);

  for (const { pass, what } of await planChecks(page)) {
    check(pass, `[${label}] ${what}`);
  }

  for (const { pass, what } of await valueChecks(page, { key, sqlite: wasm })) {
    check(pass, `[${label}] ${what}`);
  }

  for (const { pass, what } of await pageChecks(page)) {
    check(pass, `[${label}] pages: ${what}`);
  }

  check(same(await chatOf(page, key), afterDelete), `[${label}] the chat untouched by all that`);
  check((await kvOf(page)).keys.every(name => PLAIN_KEYS.includes(name)), `[${label}] kv keeps only what unlock needs`);

  // On the device: the files and IndexedDB, with no text in them.
  const device = await savedOnDevice(page);
  const files = (device?.files ?? []).filter(file => file.size > 0);
  const records = device?.records ?? [];

  if (wasm) {
    check(files.reduce((sum, file) => sum + file.size, 0) > 100000, `[${label}] the database is on disk (${
      files.map(file => `${file.path} ${file.size}`).join(', ')})`);
    check(!records.some(record => record.db === 'web-rtc-chat-data'), `[${label}] nothing in IndexedDB's data`);
  } else {
    check(files.length === 0, `[${label}] nothing in the file storage`);

    const inData = records.filter(record => record.db === 'web-rtc-chat-data').length;

    check(inData > NASTY.length, `[${label}] the data is in IndexedDB (${inData} records)`);
  }

  for (const secret of SECRETS) {
    check(!files.some(file => file.text.includes(secret)) && !records.some(record => record.text.includes(secret)
      || record.key.includes(secret)), `[${label}] "${secret}" can't be read on the device`);
  }

  if (wasm) {
    // A key that doesn't open the file: the unlock stops and says so; the right one opens it again.
    await page.goto(APP_URL);
    await unlocked(page);

    const rightKey = await page.evaluate(async () => {
      const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');
      const { seal } = await import('/web-rtc-chat/src/core/crypto/seal.ts');
      const { vault } = await import('/web-rtc-chat/src/core/identity/vault.ts');
      const right = await kv.get('dbkey');

      await kv.set('dbkey', await seal(vault.vaultKey, crypto.getRandomValues(new Uint8Array(32))));

      return right;
    });

    await page.reload();
    await page.getByText(NOT_OPENED).waitFor({ timeout: 60000 });
    check(true, `[${label}] another key: the unlock stops and says so`);
    await page.evaluate(async (right) => {
      const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');

      await kv.set('dbkey', right);
    }, rightKey);
    await page.getByRole('button', { name: 'Unlock' }).click();
    await unlocked(page);
    check(same(await chatOf(page, key), afterDelete), `[${label}] the right key: all of it back`);

    // SQLite can't load (its file not downloaded): the same. (Playwright's WebKit doesn't stop a worker's requests,
    // so it can't be made to fail there.)
    if (engine !== 'webkit') {
      await context.route('**/*.wasm*', route => route.abort());
      await page.reload();
      await page.getByText(NOT_OPENED).waitFor({ timeout: 60000 });
      check(true, `[${label}] SQLite not loaded: the unlock stops and says so`);
      await context.unroute('**/*.wasm*');
      await page.reload();
      await unlocked(page);
      check(same(await chatOf(page, key), afterDelete), `[${label}] loaded again: all of it back`);
    }
  }

  // A temporary identity saves nothing: neither engine starts.
  const temporary = await browser.newContext();
  const tempPage = await temporary.newPage();
  let started = false;

  tempPage.on('worker', (worker) => {
    started ||= worker.url().includes('sqliteWorker');
  });
  await start(tempPage, 'Temporary');
  await seed(tempPage);
  check(!started, `[${label}] a temporary identity never starts SQLite`);

  const tempDevice = await savedOnDevice(tempPage);

  check(tempDevice !== null && tempDevice.files.every(file => file.size === 0)
    && !tempDevice.records.some(record => record.db === 'web-rtc-chat-data'), `[${label}] and nothing is saved`);

  await browser.close();
};

// SQLite not downloaded when an identity is made: it is saved in IndexedDB at once, and stays there.
const notDownloaded = async () => {
  section('chromium, SQLite not downloaded');

  const browser = await chromium.launch();
  const context = await browser.newContext();

  await context.route('**/*.wasm*', route => route.abort());

  const page = await context.newPage();
  const began = Date.now();

  await start(page);
  check(Date.now() - began < 15000, `IndexedDB used at once (${Date.now() - began} ms)`);
  check((await kvOf(page)).store === INDEXED_DB, 'saved in IndexedDB');

  const key = await seed(page);

  await page.reload();
  await unlocked(page);
  check((await chatOf(page, key)).length === NASTY.length, 'kept after a reload');
  await browser.close();
};

// A file of `size` random bytes in the chat, its small picture and a map piece, saved as the app saves them.
const seedFile = (page, key, size) => page.evaluate(async ({ key, size }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
  const { saveFileBytes } = await import('/web-rtc-chat/src/core/history/saveFileBytes.ts');
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');

  const bytes = new Uint8Array(size);

  for (let at = 0; at < size; at += 65536) {
    crypto.getRandomValues(bytes.subarray(at, Math.min(size, at + 65536)));
  }

  const blob = new File([bytes], 'big.bin', { type: 'application/octet-stream' });
  const id = 'file-1';

  memoryFiles.set(memoryFileKey(key, id), blob);
  store.dispatch(chat.fileAdded({
    key,
    file: {
      id,
      from: 'me',
      name: blob.name,
      size,
      mime: blob.type,
      url: URL.createObjectURL(blob),
      transferred: 0,
      status: 0,
      at: Date.now(),
    },
  }));
  store.dispatch(chat.fileCompleted({ key, id, url: URL.createObjectURL(blob) }));
  await saveFileBytes(key, id, blob);
  await historySaver.flush();
  await data.write([
    { type: 8, id: 'piece-1', bytes: new TextEncoder().encode('a map piece') },
    { type: 13, blob: (await data.attachments()).find(row => row.message === id).blob, bytes: bytes.slice(0, 9) },
  ]);
}, { key, size });

// The chat's texts, the file's hash read back from storage, its small picture, its place on the files list and the map
// piece.
const contentOf = (page, key) => page.evaluate(async (key) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { loadFileBlob } = await import('/web-rtc-chat/src/core/history/loadFileBlob.ts');
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');

  memoryFiles.clear();

  const list = store.getState().chat[key]?.messages ?? [];
  const file = list.find(m => m.kind === 1);
  let hash;

  try {
    const blob = await loadFileBlob(key, file);

    hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))]
      .map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (err) {
    hash = `error: ${err.message}`;
  }

  const piece = await data.mapPiece('piece-1');
  const { blob } = (await data.attachments()).find(row => row.chat === key && row.message === 'file-1');

  return {
    texts: list.filter(m => m.kind !== 1).map(m => m.text),
    hash,
    thumb: [...await data.thumb(blob) ?? []].join(),
    files: (await data.shelfBefore(key, 1, null, 50)).map(row => row.id).filter(id => id === 'file-1'),
    map: piece && new TextDecoder().decode(piece),
  };
}, key);

// The IndexedDB databases the app has.
const idbNames = page => page.evaluate(async () => (await indexedDB.databases()).map(db => db.name));

// A file in a chat whose content comes from `seed` (the same seed, the same bytes), saved as the app saves files.
const addFile = (page, key, id, seed, size = 2.5 * 1024 * 1024) => page.evaluate(async ({ key, id, seed, size }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');
  const { saveFileBytes } = await import('/web-rtc-chat/src/core/history/saveFileBytes.ts');
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

  const bytes = new Uint8Array(size);
  let x = seed * 2654435761 >>> 0 || 1;

  for (let i = 0; i < size; i += 1) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    bytes[i] = x & 255;
  }

  const blob = new File([bytes], `${id}.bin`, { type: 'application/octet-stream' });

  memoryFiles.set(memoryFileKey(key, id), blob);
  store.dispatch(chat.fileAdded({
    key,
    file: {
      id,
      from: 'me',
      name: blob.name,
      size,
      mime: blob.type,
      url: URL.createObjectURL(blob),
      transferred: 0,
      status: 0,
      at: Date.now(),
    },
  }));
  store.dispatch(chat.fileCompleted({ key, id, url: URL.createObjectURL(blob) }));
  await saveFileBytes(key, id, blob);
  await historySaver.flush();
}, { key, id, seed, size });

// What is saved of files: content rows, which message uses which, the contents that have something saved, and a
// hash of each file as read back from storage.
const filesOf = (page, files) => page.evaluate(async (files) => {
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');
  const { readFileChunk } = await import('/web-rtc-chat/src/core/history/readFileChunk.ts');
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { fileWrites } = await import('/web-rtc-chat/src/core/history/fileWrites.ts');

  await fileWrites(async () => undefined);
  memoryFiles.clear();

  const hashes = {};

  for (const [chat, id] of files) {
    try {
      const parts = [];

      for (let n = 0; n < 3; n += 1) {
        parts.push(await readFileChunk(chat, id, n));
      }

      hashes[id] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await new Blob(parts).arrayBuffer()))]
        .map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (err) {
      hashes[id] = `error: ${err.message}`;
    }
  }

  return {
    blobs: await data.blobs(),
    attachments: await data.attachments(),
    owners: await fileStore.owners(),
    hashes,
  };
}, files);

const deleteFile = (page, key, id) => page.evaluate(async ({ key, id }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { deleteMessage } = await import('/web-rtc-chat/src/store/thunks/chat/deleteMessage.ts');
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

  store.dispatch(deleteMessage(key, id));
  await historySaver.flush();
}, { key, id });

// The same content in three messages of two chats is saved once, with one row; each message reads it; it stays
// while any of them does, and goes with the last. With SQLite it is one file named by a random id; its fingerprint
// can't be read on the device.
const filesOnce = async (engine, { wasm = true } = {}) => {
  const label = wasm ? engine : `${engine}, no WebAssembly`;

  section(`${label}: files kept once`);

  const browser = await ENGINES[engine].launch(wasm ? {} : NO_WASM);
  // WebKit's ordinary test context has no file storage (see newContext).
  const context = wasm ? await newContext(browser) : await browser.newContext();
  const page = await context.newPage();

  await start(page);

  const sqlite = (await kvOf(page)).store === SQLITE;

  check(sqlite === wasm, `[${label}] saved in ${sqlite ? 'SQLite' : 'IndexedDB'}`);

  const a = await seed(page);
  const b = await seed(page);
  const files = [[a, 'f1'], [a, 'f2'], [b, 'f3'], [b, 'f4']];

  await addFile(page, a, 'f1', 7);
  await addFile(page, a, 'f2', 7);
  await addFile(page, b, 'f3', 7);
  await addFile(page, b, 'f4', 8);

  const saved = await filesOf(page, files);
  const shared = saved.hashes.f1;

  check(
    saved.blobs.length === 2 && saved.attachments.length === 4,
    `[${label}] 4 files, 2 contents saved (${saved.blobs.length} contents, ${saved.attachments.length} files)`,
  );
  check(
    new Set(saved.attachments.filter(x => x.message !== 'f4').map(x => x.blob)).size === 1,
    `[${label}] the three with the same content share it, across chats`,
  );
  check(!shared.startsWith('error') && saved.hashes.f2 === shared && saved.hashes.f3 === shared
    && saved.hashes.f4 !== shared && !saved.hashes.f4.startsWith('error'), `[${label}] each file reads back right`);
  check(
    saved.blobs.length > 0 && saved.blobs.every(row => /^[0-9a-f]{64}$/.test(row.hash)),
    `[${label}] each content has its fingerprint`,
  );
  check(
    same(saved.owners.toSorted(), saved.blobs.map(row => row.id).toSorted()),
    `[${label}] content is saved for exactly the rows`,
  );

  await page.reload();
  await unlocked(page);

  const reloaded = await filesOf(page, files);

  check(same(reloaded.hashes, saved.hashes) && reloaded.blobs.length === 2, `[${label}] the same after a reload`);

  await deleteFile(page, a, 'f1');
  await deleteFile(page, b, 'f3');

  const left = await filesOf(page, [[a, 'f2'], [b, 'f4']]);

  check(
    left.blobs.length === 2 && left.hashes.f2 === shared,
    `[${label}] deleting two of the three keeps it for the last`,
  );
  await deleteFile(page, a, 'f2');

  const last = await filesOf(page, [[b, 'f4']]);

  check(
    last.blobs.length === 1 && last.owners.length === 1 && last.hashes.f4 === saved.hashes.f4,
    `[${label}] deleting the last one deletes the content`,
  );

  const fingerprints = last.blobs.map(row => row.hash);
  const device = await savedOnDevice(page);

  if (sqlite) {
    const named = device.files.filter(file => file.path.startsWith('/files/'));

    check(
      named.length === 1 && named[0].path === `/files/${last.blobs[0].id}` && named[0].size > 2.5 * 1024 * 1024,
      `[${label}] one file on disk, named by its random id`,
      named.map(file => file.path).join(', '),
    );
  }

  const readable = hash => device.files.some(file => file.text.includes(hash))
    || device.records.some(record => record.text.includes(hash) || record.key.includes(hash));

  check(!fingerprints.some(readable), `[${label}] the fingerprint can't be read on the device`);

  // Delete everything (Settings): both databases and every file go, the map too.
  await page.goto(APP_URL);
  await unlocked(page);
  await page.evaluate(async () => {
    const { mapStore } = await import('/web-rtc-chat/src/core/map/mapStore.ts');

    await mapStore.write('14/1/1', new Uint8Array(1000), 'build');

    // The last file keeps being read, so it is open while everything is deleted.
    const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
    const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');
    const [{ id: blob, size, count }] = await data.blobs();

    window.setInterval(() => void fileStore.read({ blob, size, count }, 0).catch(() => undefined), 100);
  });
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Chats and backup' }).click();
  await page.getByRole('button', { name: 'Delete identity, contacts and chats' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).waitFor({ timeout: 30000 });

  const names = await idbNames(page);
  const keys = (await kvOf(page)).keys;
  const remains = await savedOnDevice(page);
  const empty = !names.includes('web-rtc-chat-data') && !names.includes('web-rtc-chat-files')
    && remains?.files.length === 0 && remains.records.length === 0 && keys.length === 0;

  check(empty, `[${label}] Delete everything leaves nothing: ${JSON.stringify({ names, remains, keys })}`);
  await browser.close();
};

// Slows the move down so it can be caught halfway: each SQLite write (the rows' move) and each batch of file pieces
// copied is sent a moment late, and counted (a resumed move skips what was copied). `window.__slowRows = false` ends
// the first; the big file's copies wait once `__copyGate` pieces of it were sent.
const slowMove = context => context.addInitScript(() => {
  const post = Worker.prototype.postMessage;

  window.__rows = 0;
  window.__pieces = 0;
  window.__copyGate = 16;
  window.__slowRows = true;
  Worker.prototype.postMessage = function (message, ...rest) {
    // SqliteOp.Write, to the SQLite worker.
    if (window.__slowRows && message?.request?.op === 8 && message.request.changes) {
      window.__rows += 1;
      setTimeout(() => post.call(this, message, ...rest), 400);

      return undefined;
    }

    // FileOp.Copy, to the file worker: only the big file's pieces are counted.
    if (message?.request?.op === 6 && message.request.shape) {
      const big = message.request.shape.size === 24 * 1024 * 1024;

      const send = () => {
        if (big && window.__pieces >= window.__copyGate) {
          setTimeout(send, 100);

          return;
        }

        window.__pieces += big ? message.request.count : 0;
        post.call(this, message, ...rest);
      };

      setTimeout(send, 250);

      return undefined;
    }

    return post.call(this, message, ...rest);
  };
});

const BIG = 24 * 1024 * 1024;
const MOVING = 'Moving saved data to faster storage';
const MOVING_FILES = /^Moving files to faster storage/;

// Whether this page's files are still moving, and whether the content of message `id` is all in its file yet.
const moveState = (page, key, id) => page.evaluate(async ({ key, id }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');

  const attachment = (await data.attachments()).find(a => a.chat === key && a.message === id);
  const row = attachment && (await data.blobs()).find(blob => blob.id === attachment.blob);
  const inFile = row ? await fileStore.have({ blob: row.id, size: row.size, count: row.count }, 1) : -1;

  return { moving: store.getState().app.filesMoving !== null, inFile: row ? inFile === row.count : false };
}, { key, id });

// Where the pieces of message `id`'s content are: how many in its file, how many still in IndexedDB.
const piecesOf = (page, key, id) => page.evaluate(async ({ key, id }) => {
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');

  const attachment = (await data.attachments()).find(a => a.chat === key && a.message === id);
  const row = (await data.blobs()).find(blob => blob.id === attachment.blob);
  const inFile = await fileStore.have({ blob: row.id, size: row.size, count: row.count }, 1);
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('web-rtc-chat-files');

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const inIdb = await new Promise((resolve, reject) => {
    const request = db.transaction('pieces').objectStore('pieces').count(IDBKeyRange.bound([row.id], [row.id, []]));

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  db.close();

  return { inFile, inIdb, count: row.count };
}, { key, id });

// Data saved in IndexedDB while SQLite couldn't load moves to SQLite once it can. First the rows and the map, behind
// a progress screen: Cancel and a closed tab leave everything in IndexedDB, and the next unlock goes on. Then the
// files, in the background with a small bar, 16 MB at a time, each batch deleted from IndexedDB once copied: every
// file opens meanwhile (also one half moved), a new file is saved in its new place at once, a deleted one doesn't
// come back, a closed tab goes on at the next unlock, and in the end both old databases are deleted.
const moving = async () => {
  section('chromium, moving from IndexedDB to SQLite');

  const browser = await chromium.launch();
  const context = await browser.newContext();

  await context.route('**/*.wasm*', route => route.abort());
  await slowMove(context);

  const page = await context.newPage();

  await start(page);

  const key = await seed(page);

  await seed(page);
  await seed(page);
  await seedFile(page, key, BIG);
  await addFile(page, key, 'gone', 9, 6 * 1024 * 1024);

  const before = await contentOf(page, key);

  check(
    (await kvOf(page)).store === INDEXED_DB && !before.hash.startsWith('error') && before.map === 'a map piece'
    && before.thumb.length > 8 && before.files.length === 1,
    'saved in IndexedDB, with files and a map piece',
  );

  // SQLite loads again: the rows move behind the screen.
  await context.unroute('**/*.wasm*');
  await page.reload();
  await page.getByRole('alertdialog', { name: MOVING }).waitFor({ timeout: 60000 });
  check(
    await page.getByText('This happens once.', { exact: false }).isVisible(),
    'the progress screen says what it is',
  );
  await page.waitForFunction(() => window.__rows >= 2, null, { timeout: 60000 });
  await page.getByRole('button', { name: 'Cancel' }).click();
  await unlocked(page);
  check((await kvOf(page)).store === INDEXED_DB, 'Cancel: still in IndexedDB');
  check(same(await contentOf(page, key), before), 'and everything is there');

  // Next unlock: the tab closed halfway this time.
  await page.reload();
  await page.getByRole('alertdialog', { name: MOVING }).waitFor({ timeout: 60000 });
  await page.waitForFunction(() => window.__rows >= 2, null, { timeout: 60000 });
  check((await kvOf(page)).store === INDEXED_DB, 'a closed tab halfway: still in IndexedDB');
  await page.close();

  const page2 = await context.newPage();

  await page2.goto(APP_URL);
  await unlocked(page2);
  await page2.getByRole('alertdialog', { name: MOVING }).waitFor({ state: 'detached', timeout: 120000 });
  await page2.evaluate(() => {
    window.__slowRows = false;
  });
  check((await kvOf(page2)).store === SQLITE, 'the next unlock finishes it: now SQLite');
  check(!(await idbNames(page2)).includes('web-rtc-chat-data'), 'the old rows are deleted');

  // The files follow in the background.
  const bar = page2.getByText(MOVING_FILES);

  await bar.waitFor({ timeout: 30000 });

  const progress = page2.getByRole('progressbar', { name: 'Moving files' });

  check(await progress.isVisible(), 'a small bar shows the files moving');
  check((await moveState(page2, key, 'file-1')).moving, 'the files are moving');
  check(same(await contentOf(page2, key), before), 'meanwhile every file opens, texts and map there too');

  await addFile(page2, key, 'new', 5);

  const added = await moveState(page2, key, 'new');

  const addedText = JSON.stringify(added);

  check(added.inFile && added.moving, `a new file is saved in its new place at once (${addedText})`);
  await deleteFile(page2, key, 'gone');
  await page2.waitForFunction(() => window.__pieces >= 16, null, { timeout: 60000 });

  // The big file's first batch moves; the gate holds the rest.
  const halfMoved = async () => (await piecesOf(page2, key, 'file-1')).inFile >= 16;

  for (const end = Date.now() + 30000; !(await halfMoved()) && Date.now() < end;) {
    await pause(200);
  }

  const half = await piecesOf(page2, key, 'file-1');

  check(
    half.inFile === 16 && half.inIdb === half.count - 16,
    `a moved batch is deleted from IndexedDB: never saved twice (${JSON.stringify(half)})`,
  );
  check(same(await contentOf(page2, key), before), 'a file half moved opens whole');

  const copied = await page2.evaluate(() => window.__pieces);

  await page2.close();

  // The next unlock goes on with the files.
  const page3 = await context.newPage();

  await page3.goto(APP_URL);
  await unlocked(page3);
  await page3.getByText(MOVING_FILES).waitFor({ timeout: 30000 });
  await page3.getByText(MOVING_FILES).waitFor({ state: 'detached', timeout: 120000 });

  const copied2 = await page3.evaluate(() => window.__pieces);
  const pieces = BIG / 1024 / 1024;

  check(
    copied === 16 && copied + copied2 === pieces,
    `the next unlock goes on from where it stopped: every piece copied once (${copied} + ${copied2})`,
  );
  check(!(await moveState(page3, key, 'file-1')).moving, 'then the bar goes');
  check(
    same(await contentOf(page3, key), before),
    'everything moved: texts, the file, its small picture, the lists, the map piece',
  );

  const names = await idbNames(page3);

  const oldGone = !names.includes('web-rtc-chat-files') && !names.includes('web-rtc-chat-data');

  check(oldGone, 'both old databases are deleted');
  await page3.reload();
  await unlocked(page3);
  await pause(1000);

  const again = await page3.getByRole('alertdialog', { name: MOVING }).isVisible()
    || await page3.getByText(MOVING_FILES).isVisible();

  check(!again, 'and nothing moves again');
  check(same(await contentOf(page3, key), before), 'kept after a reload');

  const saved = await filesOf(page3, [[key, 'file-1'], [key, 'new']]);
  const device = await savedOnDevice(page3);
  const onDisk = device?.files.filter(file => file.path.startsWith('/files/')).map(file => file.path.slice(7)).sort();

  check(
    same(onDisk, saved.blobs.map(blob => blob.id).sort()) && saved.blobs.length === 2,
    `the files are in SQLite's storage now, the deleted one not (${onDisk?.length} files, ${saved.blobs.length} rows)`,
  );
  check(!saved.hashes['file-1'].startsWith('error') && !saved.hashes.new.startsWith('error'), 'and they read back');
  await browser.close();
};

// WebKit's private window (like a test context there): no file storage, so IndexedDB keeps the data for the
// window's life, across reloads.
const privateWindow = async () => {
  section('webkit private window');

  const browser = await webkit.launch();
  const page = await (await browser.newContext()).newPage();

  await start(page);
  check((await kvOf(page)).store === INDEXED_DB, 'saved in IndexedDB');

  const key = await seed(page);
  const list = await chatOf(page, key);

  check(list.length === NASTY.length && !list.some(m => m.notice), 'the messages are there, with no note');
  await page.reload();
  await unlocked(page);
  check(same(await chatOf(page, key), list), 'and still there after a reload');
  await browser.close();
};

await runParts({
  'old chromium': () => oldVersion('chromium'),
  'old firefox': () => oldVersion('firefox'),
  'old webkit': () => oldVersion('webkit'),
  'data chromium': () => run('chromium'),
  'data firefox': () => run('firefox'),
  'data webkit': () => run('webkit'),
  'data chromium indexeddb': () => run('chromium', { wasm: false }),
  'files chromium': () => filesOnce('chromium'),
  'files firefox': () => filesOnce('firefox'),
  'files webkit': () => filesOnce('webkit'),
  'files chromium indexeddb': () => filesOnce('chromium', { wasm: false }),
  'not downloaded': notDownloaded,
  'moving': moving,
  'private window': privateWindow,
});
