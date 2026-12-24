// Captions on files: two browsers connected by hand-copied codes (the manual connection stands in for a contact, as
// in e2e-reply, so the chat is saved). The Send files window: files chosen, pasted and dropped, one left out, the
// text typed before choosing them as the caption, closing it giving the text back, Enter and the Send button, a
// caption of only spaces; the caption on the first file only, in the chosen order, shown under it with the time in its
// corner, Copy text, a reply's quote of it, none on a voice message, sent again from the saved message, kept after a
// reload and in backups. Chromium with Chromium, then Chromium with WebKit (Firefox can't connect to another browser
// in the cloud container). Then the window and the bubbles drawn on an iPhone, an Android phone and two computers,
// with screenshots if a folder is given.
//   npm run e2e -- caption [--shots=folder]
import { mkdirSync } from 'node:fs';
import { chromium, devices, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const SHOTS = process.argv[2] ?? null;

const { check, note, problem, section } = report;

const waitFor = async (what, seconds, test) => {
  for (let i = 0; i < seconds * 4; i += 1) {
    if (await test()) {
      return true;
    }

    await new Promise(resolve => setTimeout(resolve, 250));
  }

  problem(`timed out: ${what}`);

  return false;
};

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const shot = async (page, name) => {
  if (SHOTS) {
    await pause(300);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

// `device`: a viewport, or one of Playwright's phones.
const user = async (type, name, device = { width: 1000, height: 800 }) => {
  // Chromium hides its addresses behind names WebKit can't look up.
  const browser = await type.launch(type === chromium
    ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : {});
  const context = await newContext(browser, device.width ? { viewport: device } : device);
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();

  return { browser, context, page };
};

const openManual = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Connect manually' }).click();
};

const connect = async (a, b) => {
  const code = page => page.waitForFunction(() => document.querySelectorAll('textarea')[1]?.value.length > 10)
    .then(() => page.locator('textarea').nth(1).inputValue());

  await openManual(a);
  await openManual(b);
  await a.getByRole('button', { name: 'Host' }).click();
  await b.locator('textarea').first().fill(await code(a));
  await b.getByRole('button', { name: 'Join' }).click();
  await a.locator('textarea').first().fill(await code(b));
  await a.getByRole('button', { name: 'Connect', exact: true }).click();
  await a.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
  await b.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
};

const run = (page, source, arg) => page.evaluate(
  async ({ s, a }) => new Function('a', `return (async () => { ${s} })();`)(a),
  { s: source, a: arg },
);

const MODULES = `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const ui = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');
`;

// A contact with the manual connection's id, so its chat is saved like a contact's (and it has a name).
const pretendContact = page => run(page, `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set('manual', key);
  store.dispatch(contactAdded({
    id: 'manual', name: 'Peer', favourite: false, blocked: false, archived: false, verified: true, safety: 'test',
    identity: 'x', myKey: key.publicKey, secrets: ['s'.repeat(43)], sendSecret: 's'.repeat(43), lastConnected: null,
  }));
`);

const messages = page => run(page, `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  return store.getState().chat.conversations.manual ?? [];
`);

const byName = async (page, name) => (await messages(page)).find(m => m.name === name);

const arrived = (page, name) => waitFor(name, 15, async () => (await byName(page, name))?.status === DONE);

// File states, as saved (see FileStatus).
const DONE = 1;

const bubble = (page, id) => page.locator(`[data-id="${id}"]`);

const field = page => page.locator('form textarea');

const sendWindow = page => page.getByRole('dialog');

const captionBox = page => sendWindow(page).getByRole('textbox', { name: 'Add a caption…' });

const fileOf = (name, text = 'x'.repeat(2000), mimeType = 'text/plain') => (
  { name, mimeType, buffer: Buffer.from(text) }
);

// A picture made in the page, so it is a real one (its thumbnail and bubble show it).
const picture = async (page, name) => {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');

    canvas.width = 320;
    canvas.height = 200;

    const g = canvas.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 200);

    sky.addColorStop(0, '#f6a560');
    sky.addColorStop(1, '#6d4c9f');
    g.fillStyle = sky;
    g.fillRect(0, 0, 320, 200);
    g.fillStyle = '#1d2140';
    g.beginPath();
    g.moveTo(0, 200);
    g.lineTo(90, 110);
    g.lineTo(160, 170);
    g.lineTo(240, 90);
    g.lineTo(320, 200);
    g.fill();

    return canvas.toDataURL('image/png').split(',')[1];
  });

  return { name, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
};

const choose = (page, files) => page.locator('form input[type=file]').setInputFiles(files);

// What a pasted or dropped file goes through: an event carrying files, as the browser makes one.
const fireWithFiles = (page, selector, type, names) => page.evaluate(({ selector, type, names }) => {
  const data = new DataTransfer();

  names.forEach(name => data.items.add(new File(['pasted '.repeat(100)], name, { type: 'text/plain' })));

  const target = document.querySelector(selector);

  if (type === 'paste') {
    target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  } else {
    target.dispatchEvent(new DragEvent('dragover', { dataTransfer: data, bubbles: true, cancelable: true }));
    target.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
  }
}, { selector, type, names });

const listed = page => sendWindow(page).locator('li').allInnerTexts()
  .then(rows => rows.map(row => row.split('\n')[0]));

const pair = async (typeB, nameB) => {
  section(`Chromium and ${nameB}`);

  const a = await user(chromium, 'A');
  const b = await user(typeB, nameB);

  try {
    await connect(a.page, b.page);
    await pretendContact(a.page);
    await pretendContact(b.page);

    // What was typed before choosing the files is their caption.
    await field(a.page).fill('Here they are');
    await choose(a.page, [await picture(a.page, 'sunset.png'), fileOf('notes.txt'), fileOf('extra.txt')]);
    check(await sendWindow(a.page).isVisible(), 'choosing files opens the Send files window');
    check(
      await sendWindow(a.page).getByRole('heading').innerText() === 'Send 3 files',
      'its title counts them',
    );
    check(await captionBox(a.page).inputValue() === 'Here they are', 'the text typed is the caption');
    check(
      await sendWindow(a.page).locator('img').evaluate(img => img.complete && img.naturalWidth === 320),
      'a picture shows itself',
    );

    // One left out, one pasted in the caption box, one dropped on the chat behind the window.
    await sendWindow(a.page).getByRole('button', { name: 'Remove extra.txt' }).click();
    await fireWithFiles(a.page, 'dialog textarea', 'paste', ['pasted.txt']);
    await fireWithFiles(a.page, 'dialog', 'drop', ['dropped.txt']);
    check(
      (await listed(a.page)).join() === 'sunset.png,notes.txt,pasted.txt,dropped.txt',
      'one left out, a pasted and a dropped one added',
    );
    await captionBox(a.page).fill('Here they are\nfrom the trip');
    await shot(a.page, `${nameB}-window`);
    await sendWindow(a.page).getByRole('button', { name: 'Send', exact: true }).click();
    check(!await sendWindow(a.page).isVisible(), 'Send closes the window');
    check(await field(a.page).inputValue() === '', 'the composer is empty after');

    for (const name of ['sunset.png', 'notes.txt', 'pasted.txt', 'dropped.txt']) {
      await arrived(b.page, name);
    }

    const all = await messages(b.page);

    const files = page => messages(page).then(list => list.filter(m => m.kind === 1).map(m => m.name).join());

    check(await files(a.page) === 'sunset.png,notes.txt,pasted.txt,dropped.txt', 'ours are in the chosen order');
    // They go at once, each bytes on its own channel, but each is offered first on the control channel, in order:
    // the order there is the same.
    check(await files(b.page) === 'sunset.png,notes.txt,pasted.txt,dropped.txt', 'theirs are in the same order');
    check(
      (await byName(b.page, 'sunset.png')).caption === 'Here they are\nfrom the trip',
      'the first one carries the caption',
    );
    check(
      all.filter(m => m.kind === 1 && m.name !== 'sunset.png').every(m => m.caption === undefined),
      'the others none',
    );
    check((await byName(a.page, 'sunset.png')).caption === 'Here they are\nfrom the trip', 'ours has it too');

    const theirs = await byName(b.page, 'sunset.png');
    const ours = await byName(a.page, 'sunset.png');

    // Shown under the file, with the time in its corner rather than on a line of its own.
    await bubble(b.page, theirs.id).scrollIntoViewIfNeeded();
    check(
      (await bubble(b.page, theirs.id).innerText()).includes('Here they are\nfrom the trip'),
      'the caption shows in the bubble, its lines kept',
    );
    check(
      await waitFor('picture', 10, () => bubble(b.page, theirs.id).locator('img').isVisible()),
      'the picture shows above it',
    );

    const placed = await bubble(b.page, theirs.id).evaluate((el) => {
      const img = el.querySelector('img').getBoundingClientRect();
      const words = [...el.querySelectorAll('span[dir="auto"]')].at(-1).getBoundingClientRect();

      return words.top >= img.bottom;
    });

    check(placed, 'the caption is under the picture');
    await shot(b.page, `${nameB}-theirs`);
    await bubble(a.page, ours.id).scrollIntoViewIfNeeded();
    await shot(a.page, `${nameB}-ours`);

    // Copy text, and a reply's quote of it.
    await bubble(b.page, theirs.id).click({ button: 'right' });

    const items = await b.page.locator('[role="menu"] > [role="menuitem"]').allInnerTexts();

    check(
      items.join() === 'Open,Download,Reply,Forward,Copy text,Pin,Select,Delete',
      `its menu has Copy text (${items})`,
    );
    await b.page.getByRole('menuitem', { name: 'Reply', exact: true }).click();
    check(
      (await b.page.locator('form').locator('..').innerText()).includes('Peer\nHere they are'),
      'the reply bar shows the caption',
    );
    await field(b.page).fill('Lovely');
    await field(b.page).press('Enter');
    await waitFor('reply', 10, async () => (await messages(a.page)).some(m => m.text === 'Lovely'));

    const reply = (await messages(a.page)).find(m => m.text === 'Lovely');

    check(reply?.replyTo === ours.id, 'the reply answers the file');
    check(
      (await bubble(a.page, reply.id).innerText()).includes('You\nHere they are'),
      'its quote shows the caption',
    );

    // Closing the window gives the text back to the composer; nothing goes.
    const count = (await messages(a.page)).length;

    await choose(a.page, [fileOf('kept.txt')]);
    await captionBox(a.page).fill('not yet');
    await a.page.keyboard.press('Escape');
    check(!await sendWindow(a.page).isVisible(), 'Escape closes the window');
    check(await field(a.page).inputValue() === 'not yet', 'the caption goes back to the composer');
    await pause(500);
    check((await messages(a.page)).length === count, 'nothing was sent');

    // With a keyboard Enter sends from the caption box; Shift+Enter is a new line.
    await field(a.page).fill('');
    await choose(a.page, [fileOf('enter.txt')]);
    await captionBox(a.page).fill('first');
    await captionBox(a.page).press('Shift+Enter');
    await captionBox(a.page).pressSequentially('second');
    await captionBox(a.page).press('Enter');
    check(await arrived(b.page, 'enter.txt'), 'Enter sends');
    check((await byName(b.page, 'enter.txt')).caption === 'first\nsecond', 'Shift+Enter made a new line');

    // A caption of only spaces is none.
    await choose(a.page, [fileOf('spaces.txt')]);
    await captionBox(a.page).fill('   \n  ');
    await sendWindow(a.page).getByRole('button', { name: 'Send', exact: true }).click();
    check(await arrived(b.page, 'spaces.txt'), 'a file with only spaces as its caption goes');
    check((await byName(b.page, 'spaces.txt')).caption === undefined, 'without a caption');
    check(
      await bubble(b.page, (await byName(b.page, 'spaces.txt')).id).locator('[class*="caption"]').count() === 0,
      'drawn as a plain file',
    );

    // A voice message never takes one.
    await run(a.page, `${MODULES}
      const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
      const file = new File([new Uint8Array(800)], 'voice.webm', { type: 'audio/webm' });
      await store.dispatch(sendFiles('manual', [file], { note: { type: 0, duration: 1000 }, caption: 'no' }));
    `);
    check(await arrived(b.page, 'voice.webm'), 'a voice message arrives');
    check((await byName(a.page, 'voice.webm')).caption === undefined, 'ours has no caption');
    check((await byName(b.page, 'voice.webm')).caption === undefined, 'theirs neither');

    // Sent again: the caption comes from the saved message (as after a broken connection or a reload).
    await run(a.page, `${MODULES}
      const { uploadFile } = await import('/web-rtc-chat/src/store/thunks/chat/uploadFile.ts');
      const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
      const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');
      const file = new File(['waited '.repeat(50)], 'waited.txt', { type: 'text/plain' });
      memoryFiles.set(memoryFileKey('manual', 'w1'), file);
      store.dispatch(chat.fileAdded({ key: 'manual', file: { id: 'w1', from: 'me', name: 'waited.txt',
        size: file.size, mime: 'text/plain', url: URL.createObjectURL(file), transferred: 0, status: 3,
        at: Date.now() - 60000, caption: 'it waited' } }));
      await store.dispatch(uploadFile('manual', 'w1'));
    `);
    check(await arrived(b.page, 'waited.txt'), 'a waiting file goes');
    check((await byName(b.page, 'waited.txt')).caption === 'it waited', 'with the caption saved on it');

    // Saved: the caption is there after a reload, and shows.
    await pause(2500);
    await a.page.reload();
    await a.page.getByRole('button', { name: 'Settings' }).waitFor();
    await waitFor('history', 10, async () => Boolean(await byName(a.page, 'sunset.png')));
    check(
      (await byName(a.page, 'sunset.png'))?.caption === 'Here they are\nfrom the trip',
      'the caption is kept after a reload',
    );
    await run(a.page, `${MODULES}
      const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');
      store.dispatch(ui.conversationSelected('manual'));
      store.dispatch(manual.connected([]));
    `);
    check(
      await waitFor('shown', 5, async () => (await bubble(a.page, ours.id).innerText()).includes('from the trip')),
      'and shows',
    );

    // Backups: a caption that isn't a text drops its message.
    const kept = await run(a.page, `
      const { validMessages } = await import('/web-rtc-chat/src/core/backup/validMessages.ts');
      const file = (id, caption) => ({ kind: 1, id, from: 'me', name: 'a', mime: 'text/plain', size: 1, status: 1,
        caption });
      return validMessages([file('a', 'words'), file('b', undefined), file('c', 5), file('d', ['x'])])
        .map(m => m.id).join();
    `);

    check(kept === 'a,b', 'a backup keeps captions that are texts and drops the rest');
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

// The window and the bubbles on one device, with the manual chat marked connected so the composer works.
const drawn = async (label, type, device) => {
  section(`Drawn: ${label}`);

  const a = await user(type, label, device);
  const { page } = a;

  try {
    const phone = Boolean(device.isMobile);
    const photo = await picture(page, 'sunset.png');

    await run(page, `${MODULES}
      const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');
      const b64 = a;
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: 'image/png' });
      const doc = new Blob(['notes '.repeat(400)], { type: 'text/plain' });
      const file = (id, from, name, mime, b, caption) => store.dispatch(chat.fileAdded({ key: 'manual', file: {
        id, from, name, size: b.size, mime, url: URL.createObjectURL(b), transferred: b.size, status: 1,
        at: Date.now(), caption } }));
      store.dispatch(manual.connected([]));
      store.dispatch(ui.conversationSelected('manual'));
      file('p.c1', 'peer', 'sunset.png', 'image/png', blob, 'The view from the top. We got there just before the '
        + 'sun went down!');
      file('c2', 'me', 'trip-notes.txt', 'text/plain', doc, 'Notes for tomorrow');
      file('p.c3', 'peer', 'map.png', 'image/png', blob, 'ok');
      file('c4', 'me', 'plain.txt', 'text/plain', doc);
    `, photo.buffer.toString('base64'));
    await bubble(page, 'c4').waitFor();
    await bubble(page, 'c4').scrollIntoViewIfNeeded();
    await waitFor('pictures', 10, () => bubble(page, 'p.c1').locator('img').isVisible());
    await shot(page, `${label}-bubbles`);

    // A caption's last line keeps the time in the corner clear.
    const clear = await page.evaluate(() => [...document.querySelectorAll('[data-id]')]
      .filter(el => el.querySelector('[class*="caption"]'))
      .every((el) => {
        const words = [...el.querySelectorAll('[class*="caption"] span[dir="auto"]')].at(-1);
        const range = document.createRange();

        range.selectNodeContents(words);

        const last = [...range.getClientRects()].at(-1);
        const corner = el.querySelector(':scope > [class*="bubble"] > [class*="corner"]').getBoundingClientRect();

        return last.bottom <= corner.top + 1 || last.right <= corner.left || last.left >= corner.right;
      }));

    check(clear, `${label}: the time doesn't cover a caption`);

    const width = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

    check(width, `${label}: nothing wider than the screen`);

    await field(page).fill('typed first');

    const long = fileOf('a-very-long-file-name-for-the-report-of-the-year-2026-final-v2.txt');

    await choose(page, [photo, long, fileOf('budget.csv')]);
    await sendWindow(page).waitFor();
    check(await captionBox(page).inputValue() === 'typed first', `${label}: the typed text is the caption`);
    check(
      await sendWindow(page).locator('li').count() === 3,
      `${label}: the window lists the files`,
    );
    check(
      await page.evaluate(() => {
        const card = document.querySelector('dialog [class*="card"]').getBoundingClientRect();

        return card.left >= 0 && card.right <= window.innerWidth;
      }),
      `${label}: the window fits the screen`,
    );
    await shot(page, `${label}-window`);

    if (phone) {
      // On a phone's keyboard Enter is a new line; the window's Send button sends.
      await captionBox(page).press('Enter');
      check(await sendWindow(page).isVisible(), `${label}: Enter doesn't send on a phone`);
      await sendWindow(page).getByRole('button', { name: 'Send', exact: true }).tap();
    } else {
      await captionBox(page).press('Enter');
    }

    check(!await sendWindow(page).isVisible(), `${label}: sent`);
    // Only drawn as connected, so nothing really goes (the pairs above check that); the caption leaves the composer.
    check(await field(page).inputValue() === '', `${label}: the composer is empty after`);
  } finally {
    await a.browser.close();
  }
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await runParts({
  'pair chromium': () => pair(chromium, 'Chromium'),
  'pair webkit': () => pair(webkit, 'WebKit'),
  'drawn iphone': () => drawn('iphone', webkit, devices['iPhone 13']),
  'drawn android': () => drawn('android', chromium, devices['Pixel 7']),
  'drawn computer': () => drawn('chromium-desktop', chromium, { width: 1280, height: 800 }),
  'drawn mac': () => drawn('mac-desktop', webkit, { width: 1280, height: 800 }),
});
