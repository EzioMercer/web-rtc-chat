// Saved chats and backups, in Chromium, Firefox and WebKit: chats and files survive a reload; backups (text only,
// with media, per chat, skipped chats) restore on a new device and across engines; name clashes; wrong passwords and
// files damaged in their text change nothing; damaged or cut further on, or the tab closed while the files come, only
// the missing files are brought by the same backup chosen again; cancelling; one tab at a time; changing protection
// keeps everything; a big backup is made and restored while the app is used, and never fills the memory.
//   npm run e2e -- backup
// BIG_MB sets the big backup's size (default 1024).
import { execSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { tempDir } from './lib/tempDir.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const ENGINES = { chromium, firefox, webkit };
const BIG_MB = Number(process.env.BIG_MB ?? 1024);
const dir = tempDir('backup');
const browsers = [];

const { check, note, section } = report;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const browserFor = async (engine) => {
  const browser = await ENGINES[engine].launch();

  browsers.push(browser);

  return browser;
};

// A new device: a fresh browser profile with the app open on the setup screen.
const device = async (engine) => {
  const browser = await browserFor(engine);
  const context = await newContext(browser, { acceptDownloads: true });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${engine}] page error: ${err.message}`));
  await page.goto(APP_URL);
  await page.getByRole('button', { name: 'Create my identity' }).waitFor();

  return { engine, context, page };
};

// `root`: the page, or the dialog the picker is in.
const choose = async (root, protection, passphrase) => {
  await root.getByText(protection, { exact: true }).click();

  if (passphrase) {
    await root.getByRole('textbox', { name: 'Passphrase' }).fill(passphrase);
  }
};

const create = async (page, protection = 'No protection', passphrase) => {
  await choose(page, protection, passphrase);
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
};

// Contacts with our real key for each, messages and files, put straight into the store (no peers needed): the
// app saves them as it would saves ones that arrived. `chats`: [{ name, texts, files: [{ name, mime, size }] }].
const seed = (page, chats) => page.evaluate(async (chats) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
  const { saveFileBytes } = await import('/web-rtc-chat/src/core/history/saveFileBytes.ts');

  const random = n => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n))))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const ids = [];

  for (const { name, texts, files, id: given } of chats) {
    const id = given ?? random(12);
    const key = await newContactKey();

    ids.push(id);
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
    texts.forEach((text, i) => {
      if (i % 2) {
        store.dispatch(chat.peerTextReceived({ key: id, id: `p.${random(8)}`, text, at: Date.now() }));
      } else {
        store.dispatch(chat.messageQueued({ key: id, id: random(10), text }));
      }
    });

    for (const [i, file] of (files ?? []).entries()) {
      const bytes = new Uint8Array(file.size);

      // Text files get repeating text (it zips), the rest random bytes (it doesn't).
      if (file.mime.startsWith('text/')) {
        const text = `line ${i} of ${name}\n`.repeat(Math.ceil(file.size / 12));

        bytes.set(new TextEncoder().encode(text).slice(0, file.size));
      } else {
        for (let at = 0; at < bytes.length; at += 65536) {
          crypto.getRandomValues(bytes.subarray(at, Math.min(bytes.length, at + 65536)));
        }
      }

      const blob = new File([bytes], file.name, { type: file.mime });
      const fileId = random(10);

      memoryFiles.set(memoryFileKey(id, fileId), blob);
      store.dispatch(chat.fileAdded({
        key: id,
        file: {
          id: fileId,
          from: i % 2 ? 'peer' : 'me',
          name: file.name,
          size: blob.size,
          mime: blob.type,
          url: URL.createObjectURL(blob),
          transferred: 0,
          status: 0,
          at: Date.now(),
          ...(file.note ? { note: file.note } : {}),
        },
      }));
      store.dispatch(chat.fileCompleted({ key: id, id: fileId, url: URL.createObjectURL(blob) }));
      // The store saves it too; wait for it, so a reload finds it.
      await saveFileBytes(id, fileId, blob);
    }
  }

  await historySaver.flush();

  return ids;
}, chats);

// Everything the app knows, in a comparable form: contacts, our public key for each, messages, and a hash of every
// file's content (read the way the app reads it: from memory or storage).
const snapshot = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const { loadFileBlob } = await import('/web-rtc-chat/src/core/history/loadFileBlob.ts');
  const { readChat } = await import('/web-rtc-chat/src/core/history/readChat.ts');

  const hex = buffer => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');

  const { contacts, chat } = store.getState();
  const chats = {};

  for (const contact of contacts.list) {
    const messages = [];
    // The whole chat (only a part of it is loaded): from the saved data, or memory for a temporary identity.
    const all = [];

    await readChat(contact.id, chat[contact.id]?.messages ?? [], (page) => {
      all.push(...page);
    });

    for (const m of all) {
      const entry = { id: m.id, kind: m.kind, from: m.from, text: m.text, pending: m.pending };

      if (m.kind === 1) {
        const { name, size, mime, status, error, note } = m;

        Object.assign(entry, { name, size, mime, status, error, note });

        if (m.status === 1) {
          try {
            const blob = await loadFileBlob(contact.id, m);

            entry.hash = hex(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
          } catch (err) {
            entry.hash = `error: ${err.message}`;
          }
        }
      }

      messages.push(entry);
    }

    chats[contact.name] = messages;
  }

  return {
    contacts: contacts.list.map(c => ({ ...c, key: contactKeys.get(c.id)?.publicKey }))
      .map(({ id, name, myKey, key }) => ({ id, name, myKey, key })),
    chats,
    // Sorted: in what order the store has the chats says nothing.
    unread: Object.entries(chat).map(([key, { unread }]) => [key, unread]).sort(([a], [b]) => (a < b ? -1 : 1)),
    paused: store.getState().app.paused,
  };
});

// What the app is doing, without reading any file.
const snapshotState = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { app, backup, chat } = store.getState();
  const messages = Object.values(chat).flatMap(({ messages }) => messages);

  return {
    paused: app.paused,
    job: backup.job !== null,
    texts: messages.flatMap(({ text }) => (text ? [text] : [])),
    names: messages.flatMap(({ name }) => (name ? [name] : [])),
  };
});

// Deletes the file message with this name, as its menu does.
const deleteFile = (page, name) => page.evaluate(async (name) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { deleteMessage } = await import('/web-rtc-chat/src/store/thunks/chat/deleteMessage.ts');
  const [chat, { messages }] = Object.entries(store.getState().chat)
    .find(([, { messages }]) => messages.some(m => m.name === name));

  await store.dispatch(deleteMessage(chat, messages.find(m => m.name === name).id));
}, name);

const openSettings = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Chats and backup' }).waitFor();
};

// Makes a backup through the dialog and returns the downloaded file's path. `perChat`: { name: { include, media } }.
// `whileRunning`: done once the window is closed, while the backup is still made; `cancel`: it is stopped then.
const exportBackup = async (page, options) => {
  const { password, media = true, perChat, passphrase, file, cancel, whileRunning, map } = options;

  await openSettings(page);
  await page.getByRole('button', { name: 'Chats and backup' }).click();
  await page.getByRole('button', { name: 'Back up' }).click();

  if (passphrase) {
    await page.getByRole('textbox', { name: 'Passphrase' }).fill(passphrase);
    await page.getByRole('button', { name: 'Confirm' }).click();
  }

  await page.getByRole('radio', { name: media ? 'Text and media' : 'Text only' }).click();

  if (perChat) {
    await page.getByText('Choose for each chat').click();

    for (const [name, choice] of Object.entries(perChat)) {
      const row = page.locator('div', { has: page.getByText(name, { exact: true }) })
        .filter({ has: page.getByRole('radio', { name: 'Media' }) }).last();

      if (choice.include === false) {
        await row.getByRole('checkbox').uncheck();
      }

      if (choice.media !== undefined) {
        await row.getByRole('radio', { name: choice.media ? 'Media' : 'Text' }).click();
      }
    }
  }

  // `map`: the "Include the saved map" box is seen (how it was found goes to `map.seen`), then set to `map.include`.
  if (map) {
    const box = page.getByRole('checkbox', { name: /Include the saved map/ });

    await box.waitFor({ timeout: 5000 }).catch(() => undefined);
    map.seen = { visible: await box.isVisible(), checked: await box.isVisible() && await box.isChecked() };

    if (map.include) {
      await box.check();
    }
  }

  await page.getByLabel('Backup password').fill(password);
  await page.getByLabel('Repeat the password').fill(password);
  await page.getByRole('button', { name: 'Make backup' }).waitFor();

  // The size estimate must be ready before the button works.
  await page.waitForFunction(() => ![...document.querySelectorAll('button')]
    .find(b => b.textContent === 'Make backup')?.disabled);

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 120000 }),
    page.getByRole('button', { name: 'Make backup' }).click(),
  ]);

  // It goes on in the background: the window can be closed.
  await page.getByRole('button', { name: 'Done' }).click({ timeout: 120000 });
  await closeDialogs(page);
  await whileRunning?.();

  if (cancel) {
    await jobBar(page, 'Making a backup').waitFor();
    await page.getByRole('button', { name: 'Cancel' }).click();

    return null;
  }

  // A WebKit window with its own profile has no browser object (see newContext).
  const path = join(dir, file ?? `${page.context().browser()?.browserType().name() ?? 'webkit'}-${Date.now()}.p2pchat`);

  await download.saveAs(path);
  await page.getByText('The backup is ready.').waitFor({ timeout: 120000 });
  check(/^p2p-chat-\d{4}-\d\d-\d\d_\d\d-\d\d\.p2pchat$/.test(download.suggestedFilename()), `file name ${download.suggestedFilename()}`);
  await closeNotice(page);

  return path;
};

// The bar above the chats while a backup is made or restored files come.
const jobBar = (page, name) => page.getByRole('progressbar', { name });

const closeNotice = page => page.getByRole('button', { name: 'Close', exact: true }).click();

// Restores a backup through the dialog. `protection` on the setup screen; `skip`: chat names; `clash`: answer;
// `missing`: only the files that aren't here yet; `leave`: the window is closed with Escape, not Done;
// `whileComing`: done once the app is open, while the files come. Returns what went wrong, as the window says it, or
// the notice after the files came; or null.
const importBackup = async (page, path, options = {}) => {
  const { password, protection, passphrase, skip = [], media, clash, perClash, missing, whileComing, leave } = options;

  if (protection) {
    await page.getByRole('button', { name: 'Restore from a backup file' }).click();
  } else {
    await openSettings(page);
    await page.getByRole('button', { name: 'Chats and backup' }).click();
    await page.getByRole('button', { name: 'Restore' }).click();
  }

  const dialog = page.getByRole('dialog', { name: 'Restore a backup' });

  await dialog.locator('input[type=file]').setInputFiles(path);

  const error = dialog.locator('p').filter({ hasText: /not a P2P Chat backup|damaged|Wrong password|newer/ });

  await Promise.race([
    dialog.getByLabel('Backup password').waitFor({ timeout: 10000 }),
    error.waitFor({ timeout: 10000 }),
  ]);

  if (await error.isVisible()) {
    return error.textContent();
  }

  await dialog.getByLabel('Backup password').fill(password);
  await dialog.getByRole('button', { name: 'Open' }).click();
  await Promise.race([
    dialog.getByRole('checkbox').or(dialog.getByRole('button', { name: 'Bring the missing files' })).first()
      .waitFor({ timeout: 30000 }),
    error.waitFor({ timeout: 30000 }),
  ]);

  if (await error.isVisible()) {
    return error.textContent();
  }

  if (missing) {
    await dialog.getByRole('button', { name: 'Bring the missing files' }).click();
    await dialog.getByRole('button', { name: 'Done' }).click({ timeout: 180000 });
    await closeDialogs(page);
    await whileComing?.();

    return filesCame(page);
  }

  for (const name of skip) {
    await dialog.getByRole('checkbox', { name }).uncheck();
  }

  if (media === false) {
    await dialog.getByRole('checkbox', { name: 'Restore files, voice and video messages' }).uncheck();
  }

  if (perClash) {
    await dialog.getByRole('checkbox', { name: 'Do the same for all' }).uncheck();

    for (const [name, answer] of Object.entries(perClash)) {
      await dialog.locator('div', { has: page.getByText(name, { exact: true }) })
        .filter({ has: page.getByRole('radio', { name: 'Both' }) }).last()
        .getByRole('radio', { name: answer }).click();
    }
  } else if (clash) {
    await dialog.getByRole('radio', { name: clash }).click();
  }

  if (protection) {
    await choose(dialog, protection, passphrase);
  }

  await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
  await Promise.race([
    dialog.getByRole('button', { name: 'Done' }).waitFor({ timeout: 180000 }),
    dialog.locator('p').filter({ hasText: /stopped|damaged|space|missing/i }).waitFor({ timeout: 180000 }),
  ]);

  if (await dialog.getByRole('button', { name: 'Done' }).isVisible()) {
    await (leave ? page.keyboard.press('Escape') : dialog.getByRole('button', { name: 'Done' }).click());
    await closeDialogs(page);
    await whileComing?.();

    return filesCame(page);
  }

  return dialog.locator('p').filter({ hasText: /stopped|damaged|space|missing/i }).first().textContent();
};

// Waits until a restore's files came or stopped coming: null, or what the notice says (and closes it).
const filesCame = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  await jobBar(page, 'Restoring files').waitFor({ state: 'detached', timeout: 300000 });

  const notice = page.getByText('Not everything is restored yet.');

  if (!await notice.isVisible()) {
    return null;
  }

  const said = await notice.locator('..').textContent();

  await closeNotice(page);

  return said;
};

// Escape until no window is left: each one steps back to the window it replaced, then Settings closes.
const closeDialogs = async (page) => {
  for (let i = 0; i < 6 && await page.locator('dialog[open]').count(); i += 1) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
  }
};

// Messages as a restore should show them: files without media say they were left out.
const withoutMedia = chats => Object.fromEntries(Object.entries(chats).map(([name, messages]) => [
  name,
  messages.map(m => (m.kind === 1 && m.status === 1
    // FileError.LeftOut
    ? { ...m, status: 2, error: 2, hash: undefined }
    : m)),
]));

const CHATS = [
  {
    name: 'Bob',
    texts: Array.from({ length: 450 }, (_, i) => `message ${i} for Bob ✓ ünïcødé`),
    files: [
      // The oldest, so the last in the backup's files: nothing of it has to come, and the photo before it is the one
      // damaged below.
      { name: 'empty.bin', mime: 'application/octet-stream', size: 0 },
      { name: 'photo.jpg', mime: 'image/jpeg', size: 2.5 * 1024 * 1024 + 17 },
      { name: 'notes.txt', mime: 'text/plain', size: 3 * 1024 * 1024 },
      { name: 'voice.webm', mime: 'audio/webm', size: 40000, note: { type: 0, duration: 3000, wave: [1, 5, 9] } },
    ],
  },
  { name: 'Carol', texts: ['hi Carol', 'hi!'], files: [{ name: 'clip.mp4', mime: 'video/mp4', size: 700000 }] },
  { name: 'Dave', texts: [] },
];

// 1. Saved chats survive a reload, and a full backup restores on a new device, in every engine.
const roundTrip = async (engine) => {
  const a = await device(engine);

  await create(a.page);
  await seed(a.page, CHATS);

  const before = await snapshot(a.page);

  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();

  const reloaded = await snapshot(a.page);

  check(same(reloaded, before), `[${engine}] chats, files and unread counts survive a reload`);

  const readable = Object.values(before.chats).flat().filter(m => m.hash && !m.hash.startsWith('error'));

  check(readable.length === 5, `[${engine}] every file reads back`);

  const full = await exportBackup(a.page, { password: 'correct horse battery staple' });
  const textOnly = await exportBackup(a.page, { password: 'pw2 pw2 pw2 pw2 pw2', media: false });
  const partial = await exportBackup(a.page, {
    password: 'pw3 pw3 pw3 pw3 pw3',
    perChat: { Carol: { media: false }, Dave: { include: false } },
  });

  check(!(await snapshot(a.page)).paused, `[${engine}] back online after the backups`);

  const fullSize = statSync(full).size;

  // 3.24 MB of random files, and a 3 MB text file that zips to almost nothing.
  const MB = 1024 * 1024;

  check(fullSize > 3.2 * MB && fullSize < 3.5 * MB, `[${engine}] full backup, text zipped: ${fullSize}`);
  check(statSync(textOnly).size < 60000, `[${engine}] text-only backup is small: ${statSync(textOnly).size}`);

  // New device, every protection.
  const b = await device(engine);

  check(await importBackup(b.page, full, { password: 'correct horse battery staple', protection: 'No protection' })
    === null, `[${engine}] full backup restores on a new device`);

  const restored = await snapshot(b.page);

  check(same(restored.contacts, before.contacts), `[${engine}] contacts and our keys restored`);
  check(same(restored.chats, before.chats), `[${engine}] messages and files restored byte for byte`);

  await b.page.reload();
  await b.page.getByRole('button', { name: 'Settings' }).waitFor();
  check(same((await snapshot(b.page)).chats, before.chats), `[${engine}] restored chats survive a reload`);

  const c = await device(engine);

  // Closed with Escape: that opens the app too, as Done does.
  const temporary = await importBackup(
    c.page,
    textOnly,
    { password: 'pw2 pw2 pw2 pw2 pw2', protection: 'Temporary', leave: true },
  );

  check(temporary === null, `[${engine}] text-only backup restores into a temporary identity`);
  check(same((await snapshot(c.page)).chats, withoutMedia(before.chats)), `[${engine}] text only: files say left out`);

  const d = await device(engine);

  check(await importBackup(d.page, partial, {
    password: 'pw3 pw3 pw3 pw3 pw3',
    protection: 'Passphrase',
    passphrase: 'restore pass phrase words five',
  }) === null, `[${engine}] per-chat backup restores with a passphrase`);

  const part = await snapshot(d.page);

  check(same(Object.keys(part.chats), ['Bob', 'Carol']), `[${engine}] a chat left out of the backup stays out`);
  check(same(part.chats.Bob, before.chats.Bob), `[${engine}] Bob with media`);
  check(same(part.chats.Carol, withoutMedia({ Carol: before.chats.Carol }).Carol), `[${engine}] Carol without media`);

  // The passphrase protects it after a reload.
  await d.page.reload();
  await d.page.getByLabel('Passphrase').fill('restore pass phrase words five');
  await d.page.getByRole('button', { name: 'Unlock' }).click();
  await d.page.getByRole('button', { name: 'Settings' }).waitFor();
  check(same((await snapshot(d.page)).chats.Bob, before.chats.Bob), `[${engine}] unlocks with the new passphrase`);

  return { a, before, full };
};

// The first bytes of a backup: its text, the first part of the file, is longer here.
const IN_TEXT = 3000;

const fileOf = (name, bytes) => {
  const path = join(dir, `${name}.p2pchat`);

  writeFileSync(path, bytes);

  return path;
};

const withChange = (bytes, at) => {
  const changed = Buffer.from(bytes);

  changed[at] ^= 1;

  return changed;
};

// 2. Errors change nothing.
const errors = async ({ a, before, full }) => {
  const { engine, page } = a;
  const bytes = readFileSync(full);
  const random = fileOf('random', Buffer.from('this is not a backup at all'));
  const cut = fileOf(`cut-${engine}`, bytes.subarray(0, IN_TEXT));
  const flipped = fileOf(`flipped-${engine}`, withChange(bytes, IN_TEXT));

  check(/not a P2P Chat backup/.test(await importBackup(page, random, { password: 'x' }) ?? ''), `[${engine}] a file that isn't a backup is refused`);
  await closeDialogs(page);
  check(/Wrong password/.test(await importBackup(page, full, { password: 'wrong password' }) ?? ''), `[${engine}] a wrong password is refused`);
  await closeDialogs(page);
  check(/damaged/.test(await importBackup(page, cut, { password: 'correct horse battery staple' }) ?? ''), `[${engine}] a backup cut off in its text is refused`);
  await closeDialogs(page);
  check(/damaged/.test(await importBackup(page, flipped, { password: 'correct horse battery staple' }) ?? ''), `[${engine}] a byte changed in its text is noticed`);
  await closeDialogs(page);

  const after = await snapshot(page);

  check(same(after.chats, before.chats) && !after.paused, `[${engine}] after failed restores nothing changed`);
};

// 3. A backup damaged or cut off in its files, or a tab closed while they come: the messages are here, the files that
// aren't say so, and the same backup chosen again brings only those.
const interrupted = async ({ engine, before, full }) => {
  const password = 'correct horse battery staple';
  const bytes = readFileSync(full);
  const files = Object.values(before.chats).flat().filter(message => message.hash);

  const here = async page => Object.values((await snapshot(page)).chats).flat()
    .filter(({ hash }) => hash && !hash.startsWith('error')).length;

  const cases = {
    'cut off': bytes.subarray(0, Math.floor(bytes.length * 0.7)),
    'changed': withChange(bytes, Math.floor(bytes.length / 2)),
  };

  for (const [what, damaged] of Object.entries(cases)) {
    const { page } = await device(engine);
    const path = fileOf(`${what}-${engine}`, damaged);
    const said = await importBackup(page, path, { password, protection: 'No protection' });

    const told = /damaged/.test(said ?? '') && /n't here yet/.test(said ?? '');

    check(told, `[${engine}] ${what} in its files: ${said}`);

    const some = await here(page);

    check(some < files.length, `[${engine}] ${what}: ${some} of ${files.length} files are here`);
    await page.reload();
    await page.getByRole('button', { name: 'Settings' }).waitFor();
    check(await here(page) === some, `[${engine}] ${what}: the same after a reload`);

    // The biggest one, in the first chat, isn't here in either.
    await page.getByRole('button', { name: /^Bob/ }).first().click();
    await page.getByText('Not restored yet').first().waitFor({ timeout: 10000 }).catch(() => undefined);
    check(await page.getByText('Not restored yet').first().isVisible(), `[${engine}] ${what}: its bubble says so`);
    await openSettings(page);
    await page.getByRole('button', { name: 'Chats and backup' }).click();

    const inSettings = page.getByText(/from the backup made on .* here yet/);

    check(await inSettings.isVisible(), `[${engine}] ${what}: Settings says so`);
    await closeDialogs(page);

    // Only the files come: a message written since stays.
    await page.locator('form textarea').fill('written since');
    await page.keyboard.press('Enter');

    const rest = await importBackup(page, full, { password, missing: true });
    const after = await snapshot(page);

    check(rest === null, `[${engine}] ${what}: the same backup brings the rest (${rest})`);
    check(after.chats.Bob.at(-1).text === 'written since', `[${engine}] ${what}: a newer message stays`);
    after.chats.Bob.pop();
    check(same(after.chats, before.chats), `[${engine}] ${what}: every file is here now`);
  }
};

// 4. Restoring into a device that has chats: same entry replaced, name clashes answered.
const clashes = async ({ engine, full, before }) => {
  for (const [answer, expect] of [
    ['This device\'s', { names: ['Bob', 'Carol', 'Dave'], bobFromBackup: false }],
    ['Backup\'s', { names: ['Bob', 'Carol', 'Dave'], bobFromBackup: true }],
    ['Both', { names: ['Bob', 'Bob', 'Carol', 'Dave'], bobFromBackup: true }],
  ]) {
    const e = await device(engine);

    await create(e.page);
    await seed(e.page, [{ name: 'Bob', texts: ['a different Bob'] }]);

    const restored = await importBackup(e.page, full, { password: 'correct horse battery staple', clash: answer });

    check(restored === null, `[${engine}] restore with a name clash, answer "${answer}"`);

    const got = await snapshot(e.page);
    const names = got.contacts.map(c => c.name);
    const backupBob = got.contacts.some(c => c.id === before.contacts[0].id);

    const ok = same(names, expect.names) && backupBob === expect.bobFromBackup;

    check(ok, `[${engine}] "${answer}": contacts ${names.join(', ')}`);
  }

  // Answering each clash on its own.
  const f = await device(engine);

  await create(f.page);
  await seed(f.page, [{ name: 'Bob', texts: ['other Bob'] }, { name: 'Carol', texts: ['other Carol'] }]);
  await importBackup(f.page, full, {
    password: 'correct horse battery staple',
    perClash: { Bob: 'This device\'s', Carol: 'Backup\'s' },
  });

  const each = await snapshot(f.page);

  check(same(each.contacts.map(c => c.name), ['Bob', 'Carol', 'Dave'])
    && same(each.chats.Bob.map(m => m.text), ['other Bob'])
    && same(each.chats.Carol, before.chats.Carol), `[${engine}] each clash answered on its own`);

  // Restoring the same backup again replaces the same chats (no duplicates), keeping a chat that is only here.
  const g = await device(engine);

  await create(g.page);

  const into = await importBackup(g.page, full, { password: 'correct horse battery staple' });

  check(into === null, `[${engine}] restore into an existing device`);
  await seed(g.page, [{ name: 'Erin', texts: ['only on this device'] }]);
  await importBackup(g.page, full, { password: 'correct horse battery staple' });

  const again = await snapshot(g.page);

  check(same(again.contacts.map(c => c.name), ['Bob', 'Carol', 'Dave', 'Erin'])
    && same(again.chats.Bob, before.chats.Bob), `[${engine}] restoring twice replaces, keeps others`);

  // Skipping a chat at restore.
  const h = await device(engine);

  await importBackup(h.page, full, {
    password: 'correct horse battery staple',
    protection: 'No protection',
    skip: ['Carol'],
    media: false,
  });

  const names = (await snapshot(h.page)).contacts.map(c => c.name);

  check(same(names, ['Bob', 'Dave']), `[${engine}] a chat unchecked at restore is left out`);
};

// 5. Protection changes keep chats and files; one tab at a time; a file cut off by a reload; saving fails loudly.
const device2 = async (engine) => {
  const a = await device(engine);

  await create(a.page);
  await seed(a.page, [CHATS[0]]);

  const before = await snapshot(a.page);

  const change = async (protection, passphrase) => {
    await openSettings(a.page);
    await a.page.getByRole('button', { name: /^Protection/ }).click();
    await a.page.getByRole('button', { name: 'Change protection' }).click();
    await choose(a.page, protection, passphrase);
    await a.page.getByRole('button', { name: 'Switch' }).click();

    // Going temporary asks first, in the app's own window: it deletes the saved copy.
    if (protection === 'Temporary') {
      await a.page.getByRole('alertdialog', { name: 'Switch to temporary?' })
        .getByRole('button', { name: 'Switch' })
        .click();
    }

    await a.page.getByRole('dialog', { name: 'Protection', exact: true }).waitFor();
    await closeDialogs(a.page);
  };

  await change('Passphrase', 'one two three four five');
  await a.page.reload();
  await a.page.getByLabel('Passphrase').fill('one two three four five');
  await a.page.getByRole('button', { name: 'Unlock' }).click();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();
  check(same((await snapshot(a.page)).chats, before.chats), `[${engine}] no protection → passphrase keeps everything`);

  await change('Temporary');
  check(same((await snapshot(a.page)).chats, before.chats), `[${engine}] → temporary keeps everything in memory`);
  await change('No protection');
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();
  check(same((await snapshot(a.page)).chats, before.chats), `[${engine}] temporary → no protection saves it again`);

  // A second tab waits until the first closes.
  const second = await a.context.newPage();

  await second.goto(APP_URL);
  await second.getByText('Open in another tab').waitFor();
  check(true, `[${engine}] a second tab waits`);
  await a.page.close();
  await second.getByRole('button', { name: 'Settings' }).waitFor({ timeout: 15000 });
  check(same((await snapshot(second)).chats, before.chats), `[${engine}] it opens once the first tab closes`);

  // A file still arriving when the app closes is marked as stopped.
  await second.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
    const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
    const key = store.getState().contacts.list[0].id;

    const file = {
      id: 'p.half',
      from: 'peer',
      name: 'half.bin',
      size: 5e6,
      mime: '',
      url: null,
      transferred: 1,
      at: Date.now(),
    };

    file.status = 0;

    store.dispatch(chat.fileAdded({ key, file }));
    await historySaver.flush();
  });
  await second.reload();
  await second.getByRole('button', { name: 'Settings' }).waitFor();

  const half = (await snapshot(second)).chats.Bob.at(-1);

  // FileError.Interrupted
  check(half.status === 2 && half.error === 1, `[${engine}] a cut-off transfer says so`);

  // A full device: the chat says once that it wasn't saved.
  const notes = await second.evaluate(async () => {
    const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
    const write = data.write;
    const key = store.getState().contacts.list[0].id;

    // The browser's "storage is full".
    data.write = () => Promise.reject(new DOMException('full', 'QuotaExceededError'));
    store.dispatch(chat.messageQueued({ key, id: 'q1', text: 'no room' }));
    await new Promise(resolve => setTimeout(resolve, 1000));
    store.dispatch(chat.messageQueued({ key, id: 'q2', text: 'still no room' }));
    await new Promise(resolve => setTimeout(resolve, 1000));
    data.write = write;

    const saveNotes = ['notice.storageFull', 'notice.saveFailed'];

    return store.getState().chat[key].messages.filter(m => saveNotes.includes(m.notice?.key)).length;
  });

  check(notes === 1, `[${engine}] a full device is reported once (${notes})`);
};

// Which storage this device uses, how many contents it keeps, and its saved map's piece names.
const stored = page => page.evaluate(async () => {
  const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const { mapStore } = await import('/web-rtc-chat/src/core/map/mapStore.ts');

  return {
    // StoreKind: 0 IndexedDB, 1 SQLite.
    kind: await kv.get('store'),
    blobs: (await data.blobs()).length,
    attachments: (await data.attachments()).length,
    pieces: Object.keys(await mapStore.all()).sort(),
  };
});

// 6. Cancelling a backup; a big backup streams to disk without filling the memory, and is made and restored while the
// app is used (Chromium).
// A new Chromium device with its profile on disk: throwaway profiles get too little storage for a big backup.
const diskDevice = async () => {
  const context = await chromium.launchPersistentContext(tempDir('backup-profile'), {
    acceptDownloads: true,
  });
  const page = await context.newPage();

  browsers.push(context);
  await page.goto(APP_URL);
  await page.getByRole('button', { name: 'Create my identity' }).waitFor();

  return { engine: 'chromium', context, page };
};

// Memory (bytes) of this test's own browsers now: the processes it started, and theirs. Others on the machine may be
// testing too.
const browserMemory = () => {
  const all = execSync('ps -eo pid=,ppid=,rss=').toString().trim().split('\n')
    .map(line => line.trim().split(/\s+/).map(Number));
  const own = new Set([process.pid]);

  // A process is listed after the one that started it, but for numbers that began again from the start.
  for (let size = 0; size !== own.size;) {
    size = own.size;
    all.filter(([, parent]) => own.has(parent)).forEach(([pid]) => own.add(pid));
  }

  return all
    .filter(([pid]) => own.has(pid) && pid !== process.pid)
    .reduce((sum, [, , kilobytes]) => sum + kilobytes * 1024, 0);
};

// How much more memory than before this test's browsers used at most while `run` ran.
const peakMemory = async (run) => {
  const before = browserMemory();
  let peak = before;

  const timer = setInterval(() => {
    peak = Math.max(peak, browserMemory());
  }, 200);

  try {
    return { result: await run(), growth: peak - before };
  } finally {
    clearInterval(timer);
  }
};

const big = async () => {
  // Only this part's browsers, so the memory measured is theirs.
  await Promise.all(browsers.splice(0).map(browser => browser.close().catch(() => undefined)));

  const a = await diskDevice();
  // Of a type a chat shows no preview of: the chat is opened meanwhile, and a video near the screen is read whole.
  const files = Array.from({ length: Math.ceil(BIG_MB / 256) }, (_, i) => ({
    name: `big-${i}.zip`,
    mime: 'application/zip',
    size: Math.min(256, BIG_MB - i * 256) * 1024 * 1024,
  }));

  await create(a.page);
  await seed(a.page, [{ name: 'Big', texts: ['big files'], files }]);
  // From now on the files come from storage, not from memory.
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();

  const before = await snapshot(a.page);

  await exportBackup(a.page, { password: 'cancel me now please', cancel: true, whileRunning: async () => {
    check(!(await snapshotState(a.page)).paused, '[chromium] online while a backup is made');
  } });

  const stopped = await a.page.getByText('It was stopped.').waitFor({ timeout: 30000 }).then(() => true, () => false);

  check(stopped, '[chromium] a backup can be cancelled');
  await closeNotice(a.page);

  const started = Date.now();
  const made = await peakMemory(() => exportBackup(a.page, {
    password: 'big backup password',
    file: 'big.p2pchat',
    whileRunning: async () => {
      await jobBar(a.page, 'Making a backup').waitFor();
      await a.page.getByRole('button', { name: /^Big/ }).first().click();
      await a.page.locator('form textarea').fill('written meanwhile');
      await a.page.keyboard.press('Enter');
      // The oldest file: its content is the last to be written.
      await deleteFile(a.page, 'big-0.zip');

      const { job, texts, names } = await snapshotState(a.page);

      const changed = job && texts.includes('written meanwhile') && !names.includes('big-0.zip');

      check(changed, `[chromium] a message written and a file deleted while the backup is made (${names})`);
    },
  }));
  const seconds = (Date.now() - started) / 1000;

  check(statSync(made.result).size > BIG_MB * 1024 * 1024, `[chromium] ${BIG_MB} MB backup made in ${seconds} s`);
  note(`memory grew by at most ${Math.round(made.growth / 1024 / 1024)} MB while making it`);
  check(made.growth < BIG_MB * 1024 * 1024 / 2, '[chromium] the backup streams to disk, not memory');
  check((await stored(a.page)).blobs === files.length - 1, '[chromium] the deleted file\'s bytes are gone after it');

  const b = await diskDevice();
  const restoreStarted = Date.now();
  let opened = 0;

  const restored = await peakMemory(() => importBackup(b.page, made.result, {
    password: 'big backup password',
    protection: 'No protection',
    whileComing: async () => {
      await b.page.getByRole('button', { name: 'Settings' }).waitFor();
      opened = (Date.now() - restoreStarted) / 1000;
      await jobBar(b.page, 'Restoring files').waitFor();
      await b.page.getByRole('button', { name: /^Big/ }).first().click();
      await b.page.getByText('Still being restored').first().waitFor({ timeout: 5000 }).catch(() => undefined);

      const messagesHere = await b.page.getByText('big files').last().isVisible();

      check(messagesHere, '[chromium] the messages are here while files come');
      check(await b.page.getByText('Still being restored').first().isVisible(), '[chromium] a file on its way says so');
      check(!(await snapshotState(b.page)).paused, '[chromium] online while files come');
      // The tab closes while they come.
      await b.page.reload();
      await b.page.getByRole('button', { name: 'Settings' }).waitFor();
    },
  }));

  check(restored.result === null, '[chromium] the big backup restores');
  note(`the app opened after ${opened} s`);
  note(`memory grew by at most ${Math.round(restored.growth / 1024 / 1024)} MB while restoring it`);

  const rest = await peakMemory(() => importBackup(b.page, made.result, {
    password: 'big backup password',
    missing: true,
  }));

  check(rest.result === null, '[chromium] the files a closed tab missed come from the same backup');
  note(`memory grew by at most ${Math.round(rest.growth / 1024 / 1024)} MB while bringing them`);
  check(
    Math.max(restored.growth, rest.growth) < BIG_MB * 1024 * 1024 / 2,
    '[chromium] the restore reads the file piece by piece',
  );
  check(same((await snapshot(b.page)).chats, before.chats), '[chromium] the chats as they were when the backup began');
};

// A backup keeps a content once however many messages hold it, and the saved map only when asked; restored into a
// device with SQLite, one where SQLite wasn't downloaded (IndexedDB) and a WebKit private window (IndexedDB).
const filesOnce = async () => {
  section('files kept once, and the saved map');

  const a = await device('chromium');

  await create(a.page);

  const ids = await seed(a.page, [{ name: 'Erin', texts: ['hi', 'hello'] }, { name: 'Frank', texts: ['yo'] }]);

  // One 1.5 MB content in three messages of two chats, a 0.5 MB one, and two saved map pieces of 200 KB.
  await a.page.evaluate(async (ids) => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
    const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
    const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');
    const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
    const { saveFileBytes } = await import('/web-rtc-chat/src/core/history/saveFileBytes.ts');
    const { mapStore } = await import('/web-rtc-chat/src/core/map/mapStore.ts');

    const random = (n) => {
      const bytes = new Uint8Array(n);

      for (let at = 0; at < n; at += 65536) {
        crypto.getRandomValues(bytes.subarray(at, Math.min(n, at + 65536)));
      }

      return bytes;
    };

    const shared = random(1.5 * 1024 * 1024);
    const other = random(512 * 1024);
    const files = [
      [ids[0], 'a.bin', shared],
      [ids[0], 'b.bin', shared],
      [ids[1], 'c.bin', shared],
      [ids[1], 'd.bin', other],
    ];

    for (const [i, [key, name, bytes]] of files.entries()) {
      const blob = new File([bytes], name, { type: 'application/octet-stream' });
      const id = `f${i}${Math.random().toString(36).slice(2, 8)}`;

      memoryFiles.set(memoryFileKey(key, id), blob);
      store.dispatch(chat.fileAdded({
        key,
        file: {
          id,
          from: 'me',
          name,
          size: blob.size,
          mime: blob.type,
          url: URL.createObjectURL(blob),
          transferred: 0,
          status: 0,
          at: Date.now(),
        },
      }));
      store.dispatch(chat.fileCompleted({ key, id, url: URL.createObjectURL(blob) }));
      await saveFileBytes(key, id, blob);
    }

    await historySaver.flush();
    await mapStore.write('14/8800/5400', random(200 * 1024), 'test-build');
    await mapStore.write('fonts/x', random(200 * 1024), '', true);
    await mapStore.noteBuild('test-build');
  }, ids);
  // The map's list is saved a moment after a change (SAVE_LIST_DELAY_MS).
  await a.page.waitForTimeout(3500);

  const source = await stored(a.page);
  const before = await snapshot(a.page);

  const sourceOk = source.kind === 1 && source.blobs === 2 && source.attachments === 4;

  check(sourceOk, `the source keeps 2 contents for 4 files in SQLite: ${JSON.stringify(source)}`);

  const MB = 1024 * 1024;
  const plainBox = {};
  const plain = await exportBackup(a.page, { password: 'once once once once', map: plainBox });

  const unchecked = plainBox.seen?.visible && !plainBox.seen.checked;

  check(unchecked, `the map box is there, unchecked: ${JSON.stringify(plainBox)}`);

  const plainSize = statSync(plain).size;

  check(plainSize > 2 * MB && plainSize < 2.2 * MB, `a content held by 3 messages is in the backup once: ${plainSize}`);

  const withMap = await exportBackup(a.page, {
    password: 'once once once once',
    map: { include: true },
    file: 'with-map.p2pchat',
  });
  const mapSize = statSync(withMap).size - plainSize;

  check(mapSize > 400 * 1024 && mapSize < 440 * 1024, `the map adds its 400 KB: ${mapSize}`);

  const targets = [
    ['SQLite (Chromium)', 1, async () => device('chromium')],
    // Not without WebAssembly (Lockdown Mode): the backup's password needs it (Argon2id).
    ['IndexedDB (Chromium, SQLite not downloaded)', 0, async () => {
      const browser = await browserFor('chromium');
      const context = await browser.newContext({ acceptDownloads: true });
      const page = await context.newPage();

      await context.route('**/*.wasm*', route => route.abort());
      await page.goto(APP_URL);
      await page.getByRole('button', { name: 'Create my identity' }).waitFor();

      return { page };
    }],
    ['IndexedDB (WebKit private window)', 0, async () => {
      const browser = await browserFor('webkit');
      const context = await browser.newContext({ acceptDownloads: true });
      const page = await context.newPage();

      await page.goto(APP_URL);
      await page.getByRole('button', { name: 'Create my identity' }).waitFor();

      return { page };
    }],
  ];

  for (const [name, kind, open] of targets) {
    const b = await open();
    const noMap = await importBackup(b.page, plain, { password: 'once once once once', protection: 'No protection' });
    const first = await stored(b.page);

    check(noMap === null && same((await snapshot(b.page)).chats, before.chats), `[${name}] chats and files restored`);

    const firstOk = first.kind === kind && first.blobs === 2 && first.attachments === 4;

    check(firstOk, `[${name}] 2 contents for 4 files: ${JSON.stringify(first)}`);
    check(first.pieces.length === 0, `[${name}] a backup without the map restores none`);

    const again = await importBackup(b.page, withMap, { password: 'once once once once' });
    const second = await stored(b.page);

    check(again === null && same((await snapshot(b.page)).chats, before.chats), `[${name}] restored again over itself`);
    check(second.blobs === 2 && second.attachments === 4, `[${name}] still 2 contents: ${JSON.stringify(second)}`);
    check(same(second.pieces, source.pieces), `[${name}] the map's pieces restored: ${second.pieces}`);

    const piece = await b.page.evaluate(async () => {
      const { mapStore } = await import('/web-rtc-chat/src/core/map/mapStore.ts');
      const read = await mapStore.read('14/8800/5400');

      return { size: read?.bytes.length, build: read?.build, latest: await mapStore.build() };
    });

    const pieceOk = piece.size === 200 * 1024 && piece.build === 'test-build' && piece.latest === 'test-build';

    check(pieceOk, `[${name}] a restored piece reads back: ${JSON.stringify(piece)}`);
  }

  // On the setup screen too, where the identity is new.
  const fresh = await device('chromium');
  const onSetup = await importBackup(fresh.page, withMap, {
    password: 'once once once once',
    protection: 'No protection',
  });
  const setupStored = await stored(fresh.page);

  const setupOk = onSetup === null && same(setupStored.pieces, source.pieces) && setupStored.blobs === 2;

  check(setupOk, `the map restored on the setup screen: ${onSetup} ${JSON.stringify(setupStored)}`);
};

// A backup made in one engine, restored there and in the next one.
const whole = async (engine, next) => {
  section(engine);

  const made = await roundTrip(engine);

  await errors(made);
  await interrupted({ engine, ...made });
  await clashes({ engine, ...made });
  await device2(engine);

  const target = await device(next);

  const restored = await importBackup(target.page, made.full, {
    password: 'correct horse battery staple',
    protection: 'No protection',
  });

  const ok = restored === null && same((await snapshot(target.page)).chats, made.before.chats);

  check(ok, `a ${engine} backup restores in ${next}`);
};

// Without the service worker (blocked here, as in some private windows) the backup is built in memory.
const withoutWorker = async (engine) => {
  const browser = await browserFor(engine);
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block' });
  const page = await context.newPage();

  await page.goto(APP_URL);
  await create(page);
  await seed(page, [CHATS[1]]);

  const before = await snapshot(page);
  const path = await exportBackup(page, { password: 'no worker here at all' });
  const target = await device(engine);

  const restored = await importBackup(target.page, path, {
    password: 'no worker here at all',
    protection: 'No protection',
  });
  const ok = restored === null && same((await snapshot(target.page)).chats, before.chats);

  check(ok, `[${engine}] backup without service worker`);
};

// Each device is a browser of its own: left open, all the parts' browsers would run the container out of memory.
const alone = part => async () => {
  try {
    await part();
  } finally {
    await Promise.all(browsers.splice(0).map(browser => browser.close().catch(() => undefined)));
  }
};

await runParts({
  'whole chromium': alone(() => whole('chromium', 'firefox')),
  'whole firefox': alone(() => whole('firefox', 'webkit')),
  'whole webkit': alone(() => whole('webkit', 'chromium')),
  'without worker chromium': alone(() => withoutWorker('chromium')),
  'without worker firefox': alone(() => withoutWorker('firefox')),
  'without worker webkit': alone(() => withoutWorker('webkit')),
  'big': alone(big),
  'once': alone(filesOnce),
});
