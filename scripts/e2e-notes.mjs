// Notes, the chat with yourself, in Chromium, Firefox and WebKit: the first row of the list, also while empty; a text,
// a file with a caption, a voice message and a place (no live location), none with a mark or waiting; no calls; the
// menu; a double-click reacts with nothing; a reply, an edit without "edited", a pin without a question; Select and
// Delete; a contact's text forwarded there and a note forwarded to them; all of it after a reload; Delete all notes.
// Then a temporary identity, which saves nothing, and backups: restored on a new device, into a temporary identity,
// over other notes (the window says so first), and with Notes left out. Last, the list and the chat drawn on an iPhone,
// an Android phone, a computer and in Arabic. It reaches into the app's modules, which only the dev server serves:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-notes.mjs [folder for screenshots]
// ONLY=chat, ONLY=backup or ONLY=drawn runs one part; ENGINE=chromium (or firefox, webkit) runs those in one browser.
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, devices, firefox, webkit } from 'playwright';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2] ?? null;
const KEY = 'notes';

const { check, finish, note, problem, section } = report;

// Message kinds and file states, as saved (see MessageKind, FileStatus).
const TEXT = 0;
const LOCATION = 2;
const DONE = 1;

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const waitFor = async (what, seconds, test) => {
  for (let i = 0; i < seconds * 10; i += 1) {
    if (await test()) {
      return true;
    }

    await pause(100);
  }

  problem(`timed out: ${what}`);

  return false;
};

const shot = async (page, name) => {
  if (SHOTS) {
    await pause(400);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

// A window on the setup screen. `device`: a viewport, or one of Playwright's phones.
const open = async (type, device = { width: 1100, height: 820 }, options = {}) => {
  const browser = await type.launch();
  const context = await newContext(browser, { ...(device.width ? { viewport: device } : device), ...options });
  const page = await context.newPage();

  page.setDefaultTimeout(10000);
  page.on('pageerror', err => note(`[${type.name()} error] ${err.message}`));
  // The dev server's first page takes a while: it builds the modules as they are asked for.
  await page.goto(URL, { timeout: 60000 });

  return { browser, page };
};

const create = async (page, protection = 'No protection') => {
  await page.getByText(protection, { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
};

const run = (page, source, arg) => page.evaluate(
  async ({ s, a }) => new Function('a', `return (async () => { ${s} })();`)(a),
  { s: source, a: arg },
);

const MODULES = `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
`;

// A contact who is never there.
const addContact = (page, id, name) => run(page, `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set(a.id, key);
  store.dispatch(contactAdded({
    id: a.id, name: a.name, favourite: false, blocked: false, archived: false, verified: true, safety: 'test',
    identity: 'x', myKey: key.publicKey, secrets: ['s'.repeat(43)], sendSecret: 's'.repeat(43), lastConnected: null,
  }));
`, { id, name });

const messages = (page, key = KEY) => run(page, `${MODULES}
  return store.getState().chat.conversations[a] ?? [];
`, key);

const pins = page => run(page, `${MODULES} return store.getState().chat.pins.notes ?? null;`);

// A session with Notes would mean that the app tried to connect.
const sessions = page => run(page, `${MODULES} return Object.keys(store.getState().sessions).filter(k => k === 'notes'
  || (store.getState().sessions[k] && typeof store.getState().sessions[k] === 'object'
    && 'notes' in store.getState().sessions[k]));`);

const contentOf = (page, id) => run(page, `${MODULES}
  const { loadFileBlob } = await import('/web-rtc-chat/src/core/history/loadFileBlob.ts');
  const file = store.getState().chat.conversations.notes.find(m => m.id === a);
  return (await loadFileBlob('notes', file)).text();
`, id);

const save = page => run(page, `
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
  await historySaver.flush();
`);

// `name`: "Notes" in the app's language.
const row = (page, name = 'Notes') => page.getByRole('button', { name, exact: true });

const bubble = (page, id) => page.locator(`[data-id="${id}"]`);

const field = page => page.locator('form textarea');

const write = async (page, text) => {
  await field(page).fill(text);
  await field(page).press('Enter');
  await waitFor(`"${text}" added`, 5, async () => (await messages(page)).some(m => m.text === text));
};

const menu = async (page, id, name) => {
  await bubble(page, id).scrollIntoViewIfNeeded();
  await bubble(page, id).click({ button: 'right' });
  await page.getByRole('menuitem', { name, exact: true }).click();
};

const attach = async (page, name, content, caption) => {
  await page.locator('form input[type=file]').setInputFiles([
    { name, mimeType: 'text/plain', buffer: Buffer.from(content) },
  ]);

  const dialog = page.getByRole('dialog');

  await dialog.getByRole('textbox').fill(caption);
  await dialog.getByRole('button', { name: 'Send', exact: true }).click();
  await waitFor('the file', 10, async () => (await messages(page)).some(m => m.name === name && m.status === DONE));
};

const chat = async (type) => {
  section(`Chat: ${type.name()}`);

  const { browser, page } = await open(type);

  try {
    await create(page);

    const first = page.locator('button', { hasText: 'Notes' }).first();

    check(await row(page).isVisible() && await first.isVisible(), 'the row is there before anything is written');
    await addContact(page, 'ann', 'Ann Lee');
    await run(page, `${MODULES} store.dispatch(chat.peerTextReceived({ key: 'ann', id: 'p.a1', text: 'Flat 12' }));`);
    await page.getByText('Ann Lee').first().waitFor();

    const above = (await row(page).boundingBox()).y < (await page.getByText('Ann Lee').first().boundingBox()).y;

    check(above, 'it stays above the chats');
    await row(page).click();
    await field(page).waitFor();
    check(await page.getByText('Only on this device').isVisible(), 'the header says where they are');
    check(
      !await page.getByRole('button', { name: 'Audio call' }).count()
      && !await page.getByRole('button', { name: 'Video call' }).count(),
      'no call buttons',
    );
    check(!await page.getByRole('button', { name: 'Delete all notes' }).count(), 'nothing to delete while empty');

    // Everything that can be added.
    await write(page, 'Buy milk');
    await attach(page, 'list.txt', 'milk, bread', 'The list');
    await run(page, `
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
      const { sendLocation } = await import('/web-rtc-chat/src/store/thunks/location/sendLocation.ts');
      await store.dispatch(sendFiles('notes', [new File([new Uint8Array(4000)], 'voice.webm', { type: 'audio/webm' })],
        { note: { type: 0, duration: 4000, wave: Array.from({ length: 40 }, (_, i) => (i * 7) % 32) } }));
      store.dispatch(sendLocation('notes', { lat: 40.4093, lng: 49.8671, accuracy: 10 }));
    `);

    const added = await messages(page);

    check(
      added.length === 4 && added[0].kind === TEXT && added[1].caption === 'The list' && added[2].note?.type === 0
      && added[3].kind === LOCATION,
      `a text, a file with its caption, a voice message and a place, in order (${added.length})`,
    );
    check(
      added.every(m => !m.pending && (m.status === undefined || m.status === DONE)),
      'each done at once, nothing left to confirm',
    );
    await bubble(page, added[3].id).waitFor();
    check(
      !await page.locator('[data-id]').getByText(/[◷↻✓]/).count()
      && !await page.locator('[data-id]').getByLabel(/^(Delivered|Read|Sent|Will be sent again|Not sent yet)$/).count(),
      'no delivery marks',
    );

    // The menu.
    await bubble(page, added[0].id).click({ button: 'right' });

    const items = (await page.locator('[role="menu"] > [role="menuitem"]').allInnerTexts()).join();

    check(items === 'Reply,Edit,Forward,Copy text,Pin,Select,Delete', `the menu, without reactions (${items})`);
    await page.keyboard.press('Escape');
    await bubble(page, added[0].id).dblclick();
    await pause(700);
    check((await messages(page))[0].reactions === undefined, 'a double-click doesn\'t react');
    // It selected a word, whose right click is the browser's own menu.
    await page.evaluate(() => document.getSelection()?.removeAllRanges());
    await page.keyboard.press('Escape');

    // Reply, edit, pin.
    await menu(page, added[0].id, 'Reply');
    await write(page, 'Two bottles');
    check((await messages(page)).at(-1).replyTo === added[0].id, 'a reply answers a note');
    await menu(page, added[0].id, 'Edit');
    await field(page).fill('Buy oat milk');
    await field(page).press('Enter');
    await waitFor('the edit', 5, async () => (await messages(page))[0].text === 'Buy oat milk');
    check(
      (await messages(page))[0].edited === undefined && !await page.locator('[data-id]').getByText('edited').count(),
      'an edit only changes the words',
    );
    await menu(page, added[0].id, 'Pin');
    await waitFor('the pin', 5, async () => (await pins(page))?.mine?.length === 1);
    check(
      !await page.locator('dialog[open]').count() && !(await pins(page)).shared?.length,
      'pinned without asking, for ourselves',
    );

    // Forwarding, both ways.
    await page.getByText('Ann Lee').first().click();
    await menu(page, 'p.a1', 'Forward');

    const dialog = page.getByRole('dialog');

    const names = async () => (await dialog.locator('label:has(input[type=checkbox]) [class*="name"]')
      .allInnerTexts()).join();

    check(await names() === 'Notes,Ann Lee', `the Forward window offers Notes first (${await names()})`);
    await dialog.getByRole('textbox', { name: 'Search' }).fill('NOT');
    check(await names() === 'Notes', 'the search finds it');
    await dialog.locator('label', { hasText: 'Notes' }).click();
    await dialog.getByRole('button', { name: 'Send', exact: true }).click();
    await dialog.waitFor({ state: 'detached' });

    const kept = (await messages(page)).at(-1);

    check(kept.text === 'Flat 12' && kept.forwarded === true && !kept.pending, 'their text is kept in Notes, marked');
    check(await page.getByText('Only on this device').isVisible(), 'and Notes open');
    await menu(page, added[0].id, 'Forward');
    check(await names() === 'Ann Lee', `from Notes: only contacts (${await names()})`);
    await dialog.locator('label', { hasText: 'Ann Lee' }).click();
    await dialog.getByRole('button', { name: 'Send', exact: true }).click();
    await dialog.waitFor({ state: 'detached' });

    const sent = (await messages(page, 'ann')).at(-1);

    check(sent.text === 'Buy oat milk' && sent.pending === true && !sent.forwarded, 'a note goes as our own text');
    check(!(await sessions(page)).length, 'the app never tried to connect Notes');

    // The location window.
    await row(page).click();
    await page.getByText('Only on this device').waitFor();
    await page.context().grantPermissions(['geolocation']).catch(() => undefined);
    await page.getByRole('button', { name: 'Attach' }).click();
    await page.getByRole('menuitem', { name: 'Location' }).click();
    await page.getByRole('dialog').waitFor();
    check(!await page.getByRole('dialog').getByText('Share live location').count(), 'no live location to share');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });

    // After a reload.
    const before = await messages(page);

    await save(page);
    await page.reload();
    await page.getByRole('button', { name: 'Settings' }).waitFor();
    await row(page).waitFor();
    await waitFor('the saved notes', 15, async () => (await messages(page)).length === before.length);

    const after = await messages(page);

    check(after.map(m => m.id).join() === before.map(m => m.id).join(), 'everything is there after a reload');
    check((await pins(page))?.mine?.join() === added[0].id, 'the pin too');
    check(await contentOf(page, added[1].id) === 'milk, bread', 'and the file opens');

    // Select and Delete.
    await row(page).click();
    await menu(page, kept.id, 'Select');
    await bubble(page, after.at(-2).id).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();

    const question = page.getByRole('alertdialog');

    await question.waitFor();
    check(
      await question.getByText('This can\'t be undone.').isVisible() && !await question.getByRole('checkbox').count(),
      'deleting says it is for good, with nothing for everyone',
    );
    await question.getByRole('button', { name: 'Delete', exact: true }).click();
    await question.waitFor({ state: 'detached' });

    const left = await messages(page);

    check(left.length === 4 && left.every(m => m.kind <= LOCATION), 'both gone, no marker left behind');

    // All of them.
    await page.getByRole('button', { name: 'Delete all notes' }).click();
    await question.getByRole('button', { name: 'Cancel' }).click();
    check((await messages(page)).length === 4, 'Cancel keeps them');
    await page.getByRole('button', { name: 'Delete all notes' }).click();
    await question.getByRole('button', { name: 'Delete', exact: true }).click();
    await question.waitFor({ state: 'detached' });
    check(!(await messages(page)).length && await pins(page) === null, 'Delete all notes empties it, pins too');
    check(await field(page).isVisible() && await row(page).isVisible(), 'it stays open, and in the list');
    await save(page);
    await page.reload();
    await page.getByRole('button', { name: 'Settings' }).waitFor();
    await waitFor('the other chat', 15, async () => (await messages(page, 'ann')).length === 2);
    check(!(await messages(page)).length, 'still empty after a reload, the contact\'s chat untouched');
  } finally {
    await browser.close();
  }
};

const temporary = async (type) => {
  section(`Temporary: ${type.name()}`);

  const { browser, page } = await open(type);

  try {
    await create(page, 'Temporary');
    await row(page).click();
    await write(page, 'Just for now');
    check((await messages(page)).length === 1, 'a temporary identity has Notes too');
    await page.reload();
    await page.getByRole('button', { name: 'Create my identity' }).waitFor();
    check(!await page.getByText('Just for now').count(), 'and nothing of them is left after a reload');
  } finally {
    await browser.close();
  }
};

const PASSWORD = 'notes password';

const makeBackup = async (page, without) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Chats and backup' }).click();
  await page.getByRole('button', { name: 'Back up' }).click();
  await page.getByRole('radio', { name: 'Text and media' }).click();
  await page.getByText('Choose for each chat').click();

  const box = page.getByRole('dialog').getByRole('checkbox', { name: 'Notes' });

  await box.waitFor();

  if (without) {
    await box.uncheck();
  }

  await page.getByLabel('Backup password').fill(PASSWORD);
  await page.getByLabel('Repeat the password').fill(PASSWORD);
  await page.waitForFunction(() => ![...document.querySelectorAll('button')]
    .find(button => button.textContent === 'Make backup')?.disabled);

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    page.getByRole('button', { name: 'Make backup' }).click(),
  ]);
  const path = join(mkdtempSync(join(tmpdir(), 'notes-')), 'notes.p2pchat');

  await download.saveAs(path);
  await page.getByRole('button', { name: 'Done' }).click();

  for (let i = 0; i < 6 && await page.locator('dialog[open]').count(); i += 1) {
    await page.keyboard.press('Escape');
    await pause(100);
  }

  return path;
};

// The restore window with the file open. `fresh`: from the setup screen.
const openBackup = async (page, path, fresh) => {
  if (fresh) {
    await page.getByRole('button', { name: 'Restore from a backup file' }).click();
  } else {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Chats and backup' }).click();
    await page.getByRole('button', { name: 'Restore' }).click();
  }

  const dialog = page.getByRole('dialog', { name: 'Restore a backup' });

  await dialog.locator('input[type=file]').setInputFiles(path);
  await dialog.getByLabel('Backup password').fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Open' }).click();
  await dialog.getByRole('checkbox').first().waitFor({ timeout: 30000 });

  return dialog;
};

const restore = async (dialog) => {
  await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
  await dialog.getByRole('button', { name: 'Done' }).click({ timeout: 60000 });
};

const REPLACES = /replace/i;

const backup = async (type) => {
  section(`Backup: ${type.name()}`);

  const a = await open(type);
  const b = await open(type);
  const c = await open(type);
  const d = await open(type);

  try {
    await create(a.page);
    await addContact(a.page, 'ann', 'Ann Lee');
    await run(a.page, `${MODULES}
      store.dispatch(chat.peerTextReceived({ key: 'ann', id: 'p.a1', text: 'Flat 12' }));
    `);
    await row(a.page).click();
    await write(a.page, 'Kept in the backup');
    await attach(a.page, 'list.txt', 'milk, bread', 'The list');
    await run(a.page, `${MODULES}
      store.dispatch(chat.messagePinned({ key: 'notes', id: a, everyone: false }));
    `, (await messages(a.page))[0].id);
    await save(a.page);

    const full = await makeBackup(a.page, false);
    const without = await makeBackup(a.page, true);

    // A new device.
    const fresh = await openBackup(b.page, full, true);

    check(await fresh.getByRole('checkbox', { name: 'Notes' }).isChecked(), 'the backup lists Notes');
    check(!await fresh.getByText(REPLACES).count(), 'on a new device it replaces nothing');
    await fresh.getByText('No protection', { exact: true }).click();
    await restore(fresh);
    await waitFor('restored', 15, async () => (await messages(b.page)).length === 2);

    const [text, file] = await messages(b.page);

    check(text?.text === 'Kept in the backup' && file?.caption === 'The list', 'the notes are back');
    check(await contentOf(b.page, file.id) === 'milk, bread', 'with the file\'s content');
    check((await pins(b.page))?.mine?.join() === text.id, 'and the pin');
    check((await messages(b.page, 'ann')).length === 1, 'the contact\'s chat too');

    // Into a temporary identity: in memory only.
    const memory = await openBackup(d.page, full, true);

    await memory.getByText('Temporary', { exact: true }).click();
    await restore(memory);
    await waitFor('restored in memory', 15, async () => (await messages(d.page)).length === 2);
    check(
      await contentOf(d.page, (await messages(d.page))[1].id) === 'milk, bread'
      && (await pins(d.page))?.mine?.join() === text.id,
      'a temporary identity gets them too, with the file and the pin',
    );

    // Over other notes.
    await create(c.page);
    await row(c.page).click();
    await write(c.page, 'Written here');
    await save(c.page);

    const withoutNotes = await openBackup(c.page, without, false);

    check(!await withoutNotes.getByRole('checkbox', { name: 'Notes' }).count(), 'left out: not in the backup');
    await restore(withoutNotes);
    await waitFor('the contact restored', 15, async () => (await messages(c.page, 'ann')).length === 1);
    check((await messages(c.page)).map(m => m.text).join() === 'Written here', 'and the notes here stay');

    for (let i = 0; i < 6 && await c.page.locator('dialog[open]').count(); i += 1) {
      await c.page.keyboard.press('Escape');
      await pause(100);
    }

    const over = await openBackup(c.page, full, false);

    check(await over.getByText(REPLACES).count() > 0, 'over other notes: the window says they are replaced');

    if (type === chromium) {
      await shot(c.page, 'restore');
    }

    await restore(over);
    await waitFor('replaced', 15, async () => (await messages(c.page)).length === 2);
    check((await messages(c.page))[0].text === 'Kept in the backup', 'and they are');
  } finally {
    await Promise.all([a, b, c, d].map(({ browser }) => browser.close()));
  }
};

const drawn = async (label, type, device, language = 'en') => {
  section(`Drawn: ${label}`);

  const { browser, page } = await open(type, device);

  try {
    await create(page);

    if (language !== 'en') {
      await run(page, `
        const { store } = await import('/web-rtc-chat/src/store/store.ts');
        const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');
        await store.dispatch(setLanguage(a));
      `, language);
    }

    await addContact(page, 'ann', 'Ann Lee');
    await run(page, `${MODULES}
      const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
      const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');
      const { sendLocation } = await import('/web-rtc-chat/src/store/thunks/location/sendLocation.ts');
      store.dispatch(chat.peerTextReceived({ key: 'ann', id: 'p.a1', text: 'Flat 12' }));
      store.dispatch(sendMessage('notes', 'Buy oat milk'));
      await store.dispatch(sendFiles('notes', [new File(['milk'], 'list.txt', { type: 'text/plain' })],
        { caption: 'The list' }));
      await store.dispatch(sendFiles('notes', [new File([new Uint8Array(4000)], 'voice.webm', { type: 'audio/webm' })],
        { note: { type: 0, duration: 4000, wave: Array.from({ length: 40 }, (_, i) => (i * 7) % 32) } }));
      store.dispatch(sendLocation('notes', { lat: 40.4093, lng: 49.8671, accuracy: 10 }));
    `);

    const name = await run(page, `
      const words = await import('/web-rtc-chat/src/locales/' + a + '.json');
      return words.default['notes.title'];
    `, language);

    await row(page, name).waitFor();
    await shot(page, `${label}-list`);
    await row(page, name).click();
    await field(page).waitFor();

    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

    check(fits, `${label}: nothing wider than the screen`);
    await shot(page, `${label}-chat`);
  } finally {
    await browser.close();
  }
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

const only = part => !process.env.ONLY || process.env.ONLY === part;

const engines = [chromium, firefox, webkit].filter(type => !process.env.ENGINE || process.env.ENGINE === type.name());

for (const type of engines) {
  if (only('chat')) {
    await chat(type);
    await temporary(type);
  }

  if (only('backup')) {
    await backup(type);
  }
}

if (only('drawn')) {
  await drawn('iphone', webkit, devices['iPhone 13']);
  await drawn('android', chromium, devices['Pixel 7']);
  await drawn('desktop', chromium, { width: 1280, height: 800 });
  await drawn('arabic', chromium, devices['Pixel 7'], 'ar');
}

finish();
