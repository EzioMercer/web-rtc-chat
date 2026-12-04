// The saved chats' database (encrypted SQLite in the browser's file storage, see core/storage/chatDbWorker), in
// Chromium, Firefox and WebKit. Messages, ids, slots and a contact's name shaped like SQL and HTML attacks are saved,
// shown as plain text and come back the same after a reload; deleting one leaves the rest. The places that keep a
// chat in order (planMessageWrites): new ones in between, many at one spot, out of order, the same id twice. The
// worker refuses bad keys and rows without writing anything, keeps a NUL inside an id, and deletes only the slot
// asked for. On disk the files hold no readable text. A key that doesn't open the file, or none, starts an empty
// database that saves again. When SQLite can't load, the app opens, says so and writes nothing. A temporary identity
// never starts the database; WebKit's private window keeps the chats in memory and says so. It reaches into the
// app's modules, which only the dev server serves:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-chat-db.mjs
// ENGINES=chromium,webkit limits the engines.
import { chromium, firefox, webkit } from 'playwright';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const ENGINES = { chromium, firefox, webkit };
const engines = (process.env.ENGINES ?? 'chromium,firefox,webkit').split(',');

const { check, fail, finish, note, section } = report;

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
// Text that must never be readable in the files on disk.
const SECRETS = ['DROP TABLE', 'Robert', 'window.__xss', 'long long long', 'SQLite format 3', 'CREATE TABLE', 'Eve'];

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const start = async (page, protection = 'No protection') => {
  await page.goto(URL);
  await page.getByText(protection, { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
};

const unlocked = page => page.getByRole('button', { name: 'Settings' }).waitFor();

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

  return id;
}, { nasty: NASTY, ourIds: OUR_IDS, name: NAME });

// The chat as the store has it.
const chatOf = (page, key) => page.evaluate(async (key) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return (store.getState().chat.conversations[key] ?? []).map(m => ({ id: m.id, text: m.text, notice: m.notice }));
}, key);

// The chat's rows, read from the database itself.
const rowsOf = (page, key) => page.evaluate(async (key) => {
  const { chatDb } = await import('/web-rtc-chat/src/core/storage/chatDb.ts');
  const { slots } = await import('/web-rtc-chat/src/core/history/slots.ts');

  return (await chatDb.load(slots.map.get(key))).map(row => ({ id: row.id, text: JSON.parse(row.data).text }));
}, key);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every file in the origin's private file storage, read once the app has left the page (so its worker let them go).
const filesOnDisk = async (page) => {
  await page.goto(`${URL}favicon.svg`);

  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      return await page.evaluate(async () => {
        const files = [];

        const walk = async (dir, path) => {
          for await (const [name, handle] of dir.entries()) {
            if (handle.kind === 'directory') {
              await walk(handle, `${path}${name}/`);
            } else {
              const bytes = new Uint8Array(await (await handle.getFile()).arrayBuffer());

              files.push({ path: `${path}${name}`, size: bytes.length, text: new TextDecoder('latin1').decode(bytes) });
            }
          }
        };

        await walk(await navigator.storage.getDirectory(), '/');

        return files;
      });
    } catch {
      await pause(250);
    }
  }

  return null;
};

// planMessageWrites on its own, and its places written to and read back from a scratch slot.
const planChecks = page => page.evaluate(async () => {
  const { planMessageWrites } = await import('/web-rtc-chat/src/core/history/planMessageWrites.ts');
  const { chatDb } = await import('/web-rtc-chat/src/core/storage/chatDb.ts');
  const results = [];

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const ok = (pass, what) => results.push({ pass: Boolean(pass), what });

  const text = (id, at = 1) => ({ kind: 0, id, from: 'me', text: id, at, status: 2 });

  const slot = 'plan-scratch';
  let before = [];
  let saved = new Map();
  let renumbered = 0;

  // Applies `now` like writeMessages does, to the database too.
  const apply = async (now) => {
    const plan = planMessageWrites(before, now, saved);

    await chatDb.write(slot, plan.upserts, plan.deletes);
    before = now;
    saved = plan.positions;

    return plan;
  };

  const readBack = async () => (await chatDb.load(slot)).map(row => row.id);

  const first = Array.from({ length: 10 }, (_, i) => text(`m${i}`));
  let plan = await apply(first);

  ok(plan.upserts.length === 10 && plan.deletes.length === 0, 'a new chat writes every message once');
  plan = await apply([...first]);
  ok(plan.upserts.length === 0 && plan.deletes.length === 0, 'nothing changed: nothing written');

  const middle = [...first.slice(0, 5), text('new'), ...first.slice(5)];

  plan = await apply(middle);
  ok(plan.upserts.length === 1 && plan.upserts[0].id === 'new', 'one put in the middle: only it is written');

  const edges = [text('start'), ...middle, text('end')];

  plan = await apply(edges);
  ok(plan.upserts.length === 2, 'at the start and the end: only those two');
  ok(same(await readBack(), edges.map(m => m.id)), 'read back in order');

  // Very many at one spot, one at a time: each fits between, until the places can't be told apart.
  let list = edges;

  for (let i = 0; i < 1500; i += 1) {
    list = [...list.slice(0, 3), text(`s${i}`), ...list.slice(3)];
    plan = await apply(list);

    if (plan.upserts.length > 1) {
      renumbered += 1;
    }
  }

  ok(renumbered >= 1 && renumbered <= 40, `many at one spot renumber now and then (${renumbered} times)`);
  ok(same(await readBack(), list.map(m => m.id)), 'and the order read back is right');

  const swapped = [list[1], list[0], ...list.slice(2)];

  plan = await apply(swapped);
  ok(plan.upserts.length === 1, 'two swapped: one moves');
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
  plan = planMessageWrites([], [text('d'), text('d')], new Map());
  console.error = log;
  ok(plan.upserts.length === 1 && errors.length === 1, 'the same id twice: written once, and said');

  plan = planMessageWrites([], [text('z', Number.NaN), text('y', 1.7)], new Map());
  ok(plan.upserts[0].at === 0 && plan.upserts[1].at === 1, 'a time that isn\'t a whole number is made one');

  await chatDb.deleteSlot(slot);

  return results;
});

// Requests the worker must refuse, and SQL-shaped values it must take as plain values.
const workerChecks = (page, key) => page.evaluate(async (key) => {
  const { chatDb } = await import('/web-rtc-chat/src/core/storage/chatDb.ts');
  const { slots } = await import('/web-rtc-chat/src/core/history/slots.ts');
  const results = [];

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const ok = (pass, what) => results.push({ pass: Boolean(pass), what });

  const refused = promise => promise.then(() => false, () => true);

  const real = slots.map.get(key);

  const count = async slot => (await chatDb.load(slot)).length;

  const realRows = await count(real);

  const row = (id, extra = {}) => ({ id, pos: 1, at: 1, data: '{}', ...extra });

  for (const bad of ['\' OR 1=1 --', 'A'.repeat(64), 'a'.repeat(63), `${'a'.repeat(64)}'`, `${'a'.repeat(63)}\n`]) {
    ok(await refused(chatDb.open(bad)), `a bad key refused: ${JSON.stringify(bad.slice(0, 12))}`);
  }

  ok(await count(real) === realRows, 'after the bad keys the database is still open and unchanged');

  const badWrites = [
    ['a slot too long', 'x'.repeat(65), [row('a')], []],
    ['an empty slot', '', [row('a')], []],
    ['a slot that is no text', 5, [row('a')], []],
    ['an empty id', 'bad', [row('')], []],
    ['an id too long', 'bad', [row('x'.repeat(257))], []],
    ['a place that is no number', 'bad', [row('a', { pos: Number.NaN })], []],
    ['an endless place', 'bad', [row('a', { pos: Infinity })], []],
    ['a time with a fraction', 'bad', [row('a', { at: 1.5 })], []],
    ['data that is no text', 'bad', [row('a', { data: 5 })], []],
    ['a good row then a bad one', 'bad', [row('a'), row('b', { pos: 'x' })], []],
    ['a good row and a bad delete', 'bad', [row('a')], [7]],
    ['rows that are no list', 'bad', 'rows', []],
  ];

  for (const [what, slot, upserts, deletes] of badWrites) {
    ok(await refused(chatDb.write(slot, upserts, deletes)), `refused: ${what}`);
  }

  ok(await count('bad') === 0, 'a refused write wrote nothing');
  ok(await refused(chatDb.load('x'.repeat(65))), 'a load of a bad slot refused');
  ok(await refused(chatDb.keepSlots('nope')), 'slots to keep that are no list refused');

  const sneaky = '\' OR \'1\'=\'1';
  const sneakier = 'x\') OR 1=1 --';
  const sql = '\'); DROP TABLE messages; --';

  await chatDb.write(sneaky, [row('a\u0000x', { data: sql }), row('a\u0000y', { pos: 2 })], []);
  await chatDb.write(sneakier, [row(sql)], []);
  await chatDb.write('plain', [row('a')], []);

  const nul = await chatDb.load(sneaky);

  ok(same(nul.map(r => r.id), ['a\u0000x', 'a\u0000y']), 'ids with a NUL inside kept whole and apart');
  ok(nul[0].data === sql, 'SQL in the data kept as it is');
  ok(same((await chatDb.load(sneakier)).map(r => r.id), [sql]), 'SQL as an id kept as it is');

  await chatDb.write(sneaky, [], ['a\u0000x']);
  ok(same((await chatDb.load(sneaky)).map(r => r.id), ['a\u0000y']), 'deleting one id with a NUL leaves the other');

  await chatDb.deleteSlot(sneaky);
  ok(await count(sneaky) === 0 && await count(sneakier) === 1 && await count('plain') === 1
    && await count(real) === realRows, 'deleting a slot shaped like SQL deletes only it');

  await chatDb.keepSlots([...slots.map.values(), 'plain', sneaky]);

  const kept = await count(sneakier) === 0 && await count('plain') === 1 && await count(real) === realRows;

  ok(kept, 'keeping slots removes only the others');
  await chatDb.deleteSlot('plain');

  return results;
}, key);

const run = async (engine) => {
  section(engine);

  const browser = await ENGINES[engine].launch();
  const context = await newContext(browser, { viewport: { width: 1000, height: 800 }, locale: 'en-GB' });
  const page = await context.newPage();
  const errors = [];

  page.on('pageerror', err => note(`[${engine}] page error: ${err.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });

  await start(page);

  const key = await seed(page);
  const saved = await chatOf(page, key);

  check(saved.length === NASTY.length, `[${engine}] every message in the chat (${saved.length})`);

  const rows = await rowsOf(page, key);

  check(same(rows, saved.map(({ id, text }) => ({ id, text }))), `[${engine}] the database holds them in order`);

  // Shown as text: the name and the messages, with nothing run.
  await page.getByText(NAME, { exact: true }).first().click();

  for (const text of NASTY.slice(0, 9).filter(t => !t.includes('\u0000'))) {
    if (!await page.getByText(text, { exact: true }).first().isVisible().catch(() => false)) {
      fail(`[${engine}] shown as written: ${text}`);
    }
  }

  check(await page.evaluate(() => window.__xss) === undefined, `[${engine}] nothing in them ran`);

  await page.reload();
  await unlocked(page);
  check(same(await chatOf(page, key), saved), `[${engine}] the same after a reload`);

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

  const rest = saved.filter(m => m.id !== OUR_IDS[1]);

  check(same(afterDelete, rest), `[${engine}] a deleted one stays deleted, the rest stay`);

  for (const { pass, what } of await planChecks(page)) {
    check(pass, `[${engine}] ${what}`);
  }

  for (const { pass, what } of await workerChecks(page, key)) {
    check(pass, `[${engine}] ${what}`);
  }

  check(same(await chatOf(page, key), afterDelete), `[${engine}] the chat untouched by all that`);

  // On disk: the database's files, with no text in them.
  const files = await filesOnDisk(page);
  const stored = (files ?? []).filter(file => file.size > 0);

  check(stored.reduce((sum, file) => sum + file.size, 0) > 100000, `[${engine}] the database is on disk (${
    stored.map(file => `${file.path} ${file.size}`).join(', ')})`);

  for (const secret of SECRETS) {
    check(!stored.some(file => file.text.includes(secret)), `[${engine}] "${secret}" can't be read on disk`);
  }

  // A key that doesn't open the file: an empty database that saves again.
  await page.goto(URL);
  await unlocked(page);
  await page.evaluate(async () => {
    const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');
    const { historyKeys } = await import('/web-rtc-chat/src/core/history/historyKeys.ts');
    const { sealRecord } = await import('/web-rtc-chat/src/core/history/sealRecord.ts');

    await kv.set(historyKeys.dbKey, await sealRecord(historyKeys.dbKey, crypto.getRandomValues(new Uint8Array(32))));
  });
  errors.length = 0;
  await page.reload();
  await unlocked(page);
  check((await chatOf(page, key)).length === 0, `[${engine}] another key: the chat starts empty`);
  check(errors.some(text => text.includes('Saved chats could not be read')), `[${engine}] and says why in the console`);

  const again = async (text) => {
    await page.evaluate(async ({ key, text }) => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
      const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

      store.dispatch(chat.messageQueued({ key, id: `n${Date.now()}`, text }));
      await historySaver.flush();
    }, { key, text });
    await page.reload();
    await unlocked(page);

    return (await chatOf(page, key)).map(m => m.text);
  };

  check(same(await again('after a new key'), ['after a new key']), `[${engine}] and saves again`);

  // No key at all: the same.
  await page.evaluate(async () => {
    const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');
    const { historyKeys } = await import('/web-rtc-chat/src/core/history/historyKeys.ts');

    await kv.delete(historyKeys.dbKey);
  });
  await page.reload();
  await unlocked(page);
  check((await chatOf(page, key)).length === 0, `[${engine}] no key: the chat starts empty`);
  check(same(await again('after no key'), ['after no key']), `[${engine}] and saves again`);

  // SQLite can't load (its file not downloaded): the app opens all the same and every chat says so. Nothing about
  // the chats is written meanwhile, so once it loads again the saved chat is back as it was. (Playwright's WebKit
  // doesn't stop a worker's requests, so it can't be made to fail there.)
  if (engine !== 'webkit') {
    await context.route('**/*.wasm*', route => route.abort());
    await page.reload();
    await page.getByRole('button', { name: 'Settings' }).waitFor({ timeout: 60000 });

    const broken = await chatOf(page, key);

    const said = broken.length === 1 && broken[0].notice?.key === 'notice.notLoaded';

    check(said, `[${engine}] SQLite not loaded: the app opens and the chat says so (${JSON.stringify(broken)})`);
    await page.evaluate(async (key) => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
      const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

      store.dispatch(chat.messageQueued({ key, id: 'broken1', text: 'while it was not loaded' }));
      await historySaver.flush();
    }, key);

    const notes = (await chatOf(page, key)).filter(m => m.notice).length;

    check(notes === 1, `[${engine}] said once (${notes})`);
    await context.unroute('**/*.wasm*');
    await page.reload();
    await unlocked(page);

    const back = (await chatOf(page, key)).map(m => m.text);

    check(same(back, ['after no key']), `[${engine}] loaded again: the saved chat as it was (${JSON.stringify(back)})`);
  }

  // A temporary identity saves nothing: the database never starts.
  const temporary = await newContext(browser, {});
  const tempPage = await temporary.newPage();
  let started = false;

  tempPage.on('worker', (worker) => {
    started ||= worker.url().includes('chatDbWorker');
  });
  await start(tempPage, 'Temporary');
  await seed(tempPage);
  check(!started, `[${engine}] a temporary identity never starts the database`);

  const tempFiles = await filesOnDisk(tempPage);

  check(tempFiles !== null && tempFiles.every(file => file.size === 0), `[${engine}] and nothing is on disk`);

  await browser.close();
};

// WebKit's private window (like a test context there): no file storage, so the chats are kept in this tab.
const privateWindow = async () => {
  section('webkit private window');

  const browser = await webkit.launch();
  const page = await (await browser.newContext()).newPage();

  await start(page);

  const key = await seed(page);
  const list = await chatOf(page, key);
  const notes = list.filter(m => m.notice?.key === 'notice.notKeptHere');

  check(notes.length === 1, `the chat says once it isn't kept (${notes.length})`);
  check(list.filter(m => !m.notice).length === NASTY.length, 'the messages are there meanwhile');
  check(await page.evaluate(async () => {
    const { chatDbState } = await import('/web-rtc-chat/src/core/history/chatDbState.ts');

    return chatDbState.persistent;
  }) === false, 'kept in memory');

  await browser.close();
};

try {
  for (const engine of engines) {
    await run(engine);
  }

  if (engines.includes('webkit')) {
    await privateWindow();
  }
} catch (err) {
  fail(`crashed: ${err.stack ?? err}`);
}

finish();
