// Forwarding: two browsers connected by hand-copied codes (the manual connection stands in for a contact, as in
// e2e-caption), and two more contacts on A that aren't connected (one blocked). The Forward window (Notes, then
// contacts from A to Z, the blocked one left out, Show as forwarded only for theirs), a text forwarded to two contacts
// with a note after it, the mark on both sides and in the bubble, a text forwarded without the mark, our own text never
// marked, a file forwarded back to the contact who sent it (one content on each device, not sent again), voice and
// round video messages, a live location going as a one-time place, a message from another chat, kept after a reload.
// Chromium with Chromium, then Chromium with WebKit (Firefox can't connect to another browser in the cloud container).
// Then the window and the bubbles drawn on an iPhone, an Android phone and a computer, with screenshots if a folder is
// given.
//   npm run e2e -- forward [--shots=folder]
import { mkdirSync } from 'node:fs';
import { chromium, devices, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const SHOTS = process.argv[2] ?? null;

const { check, note, problem, section } = report;

// Message kinds and file states, as saved (see MessageKind, FileStatus).
const TEXT = 0;
const LOCATION = 2;
const DONE = 1;

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const waitFor = async (what, seconds, test) => {
  for (let i = 0; i < seconds * 4; i += 1) {
    if (await test()) {
      return true;
    }

    await pause(250);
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

// `device`: a viewport, or one of Playwright's phones.
const user = async (type, name, device = { width: 1100, height: 820 }) => {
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

// A contact. The manual connection's id makes its chat saved like a contact's (and gives it a name).
const addContact = (page, id, name, blocked = false) => run(page, `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set(a.id, key);
  store.dispatch(contactAdded({
    id: a.id, name: a.name, favourite: false, blocked: a.blocked, archived: false, verified: true, safety: 'test',
    identity: 'x', myKey: key.publicKey, secrets: ['s'.repeat(43)], sendSecret: 's'.repeat(43), lastConnected: null,
  }));
`, { id, name, blocked });

const messages = (page, key = 'manual') => run(page, `${MODULES}
  return store.getState().chat.conversations[a] ?? [];
`, key);

const last = async (page, key = 'manual', count = 1) => (await messages(page, key)).slice(-count);

const contentOf = (page, key, id) => run(page, `
  const { fileIndex } = await import('/web-rtc-chat/src/core/history/fileIndex.ts');
  return fileIndex.of(a.key, a.id)?.id ?? null;
`, { key, id });

const bubble = (page, id) => page.locator(`[data-id="${id}"]`);

const field = page => page.locator('form textarea');

const forwardWindow = page => page.getByRole('dialog');

const openForward = async (page, id) => {
  await bubble(page, id).scrollIntoViewIfNeeded();
  await bubble(page, id).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Forward', exact: true }).click();
  await forwardWindow(page).waitFor();
};

// Ticks `to` in the open Forward window, writes the note, unticks the mark if asked, and sends.
const sendForward = async (page, to, { words = '', unmark = false, before } = {}) => {
  const dialog = forwardWindow(page);

  for (const name of to) {
    await dialog.locator('label', { hasText: name }).click();
  }

  if (words) {
    await dialog.getByRole('textbox', { name: 'Add a note…' }).fill(words);
  }

  if (unmark) {
    await dialog.getByRole('checkbox', { name: 'Show as forwarded' }).uncheck();
  }

  await before?.();
  await dialog.getByRole('button', { name: 'Send', exact: true }).click();
  await dialog.waitFor({ state: 'detached' });
};

const forward = async (page, id, to, options) => {
  await openForward(page, id);
  await sendForward(page, to, options);
};

// Theirs, once it arrived (whole, for a file).
const arrived = (page, what, test) => waitFor(what, 20, async () => (await messages(page)).some(test));

const pair = async (typeB, nameB) => {
  section(`Chromium and ${nameB}`);

  const a = await user(chromium, 'A');
  const b = await user(typeB, nameB);
  const shots = SHOTS && typeB === chromium;

  try {
    await connect(a.page, b.page);
    await addContact(a.page, 'manual', 'Peer');
    await addContact(b.page, 'manual', 'Peer');
    await addContact(a.page, 'ann', 'Ann Lee');
    await addContact(a.page, 'bob', 'Bob Blocked', true);
    await run(a.page, `${MODULES}
      store.dispatch(chat.peerTextReceived({ key: 'ann', id: 'p.ann1', text: 'From Ann' }));
    `);

    // B sends a text, a file, a voice and a round video message and a live location.
    await field(b.page).fill('Hello from B');
    await field(b.page).press('Enter');
    await b.page.locator('form input[type=file]').setInputFiles([
      { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('notes '.repeat(3000)) },
    ]);
    await b.page.getByRole('dialog').getByRole('button', { name: 'Send', exact: true }).click();
    await run(b.page, `${MODULES}
      const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
      const { sendLocation } = await import('/web-rtc-chat/src/store/thunks/location/sendLocation.ts');
      const wave = Array.from({ length: 40 }, (_, i) => (i * 7) % 32);
      await store.dispatch(sendFiles('manual', [new File([new Uint8Array(4000)], 'voice.webm', { type: 'audio/webm' })],
        { note: { type: 0, duration: 4000, wave } }));
      await store.dispatch(sendFiles('manual', [new File([new Uint8Array(5000)], 'video.webm', { type: 'video/webm' })],
        { note: { type: 1, duration: 3000 } }));
      store.dispatch(sendLocation('manual', { lat: 40.4093, lng: 49.8671, accuracy: 10 }, { liveFor: 15 * 60000 }));
    `);

    await arrived(a.page, 'their text', m => m.kind === TEXT && m.text === 'Hello from B');
    await arrived(a.page, 'their file', m => m.name === 'notes.txt' && m.status === DONE);
    await arrived(a.page, 'their voice message', m => m.name === 'voice.webm' && m.status === DONE);
    await arrived(a.page, 'their video message', m => m.name === 'video.webm' && m.status === DONE);
    await arrived(a.page, 'their live location', m => m.kind === LOCATION && m.liveUntil !== undefined);

    const theirs = await messages(a.page);
    const text = theirs.find(m => m.text === 'Hello from B');
    const file = theirs.find(m => m.name === 'notes.txt');
    const voice = theirs.find(m => m.name === 'voice.webm');
    const video = theirs.find(m => m.name === 'video.webm');
    const live = theirs.find(m => m.kind === LOCATION);

    // The menu and the window.
    await bubble(a.page, text.id).click({ button: 'right' });
    check(
      (await a.page.locator('[role="menu"] > [role="menuitem"]').allInnerTexts()).join()
      === 'Reply,Forward,Copy text,Pin,Select,Delete',
      'their text offers Forward after Reply',
    );
    await a.page.keyboard.press('Escape');
    await openForward(a.page, text.id);

    const rows = await forwardWindow(a.page).locator('label:has(input[type=checkbox]) [class*="name"]')
      .allInnerTexts();

    check(
      rows.join() === 'Notes,Ann Lee,Peer',
      `the window lists Notes, then the contacts from A to Z, not the blocked one (${rows})`,
    );
    check(
      await forwardWindow(a.page).getByRole('checkbox', { name: 'Show as forwarded' }).isChecked(),
      'Show as forwarded is ticked for theirs',
    );
    check(
      await forwardWindow(a.page).getByRole('button', { name: 'Send', exact: true }).isDisabled(),
      'Send waits for a contact to be ticked',
    );
    await forwardWindow(a.page).getByRole('textbox', { name: 'Search' }).fill('ann');
    check(
      (await forwardWindow(a.page).locator('label [class*="name"]').allInnerTexts()).join() === 'Ann Lee',
      'the search finds by name',
    );
    await forwardWindow(a.page).getByRole('textbox', { name: 'Search' }).fill('');

    // A text to two contacts, with a note.
    await sendForward(a.page, ['Peer', 'Ann Lee'], {
      words: 'Look at this',
      before: () => (shots ? shot(a.page, 'desktop-forward-window') : undefined),
    });

    const [ourText, ourNote] = await last(a.page, 'manual', 2);

    const ourMarked = ourText.text === 'Hello from B' && ourText.forwarded === true && ourText.from === 'me';

    check(ourMarked, 'ours: the text, marked, as a message of ours');
    check(ourNote.text === 'Look at this' && ourNote.forwarded === undefined, 'then the note, not marked');
    check(ourText.replyTo === undefined && ourText.id !== text.id, 'a new message, with no reply link');

    const [annText, annNote] = await last(a.page, 'ann', 2);

    const both = annText?.text === 'Hello from B' && annText.forwarded && annNote?.text === 'Look at this';

    check(both, 'the other contact\'s chat has both too, waiting to go');
    check(annText?.pending === true, 'waiting there until it is confirmed');

    await arrived(b.page, 'the note', m => m.text === 'Look at this');

    const [bText, bNote] = (await messages(b.page)).slice(-2);

    const theirMarked = bText.text === 'Hello from B' && bText.forwarded === true && bText.from === 'peer';

    check(theirMarked, 'theirs: the text comes marked');
    check(bNote.text === 'Look at this' && bNote.forwarded === undefined, 'and the note after it, not marked');

    const label = bubble(b.page, bText.id).getByText('Forwarded', { exact: true });

    check(await label.isVisible(), 'the bubble says Forwarded');
    check(!await bubble(b.page, bNote.id).getByText('Forwarded').isVisible(), 'the note\'s doesn\'t');
    await waitFor('confirmed', 10, async () => !(await last(a.page))[0].pending);

    // The same text without the mark: sent as ours.
    await forward(a.page, text.id, ['Peer'], { unmark: true });
    check((await last(a.page))[0].forwarded === undefined, 'unticked: no mark on ours');

    const copies = async () => (await messages(b.page)).filter(m => m.text === 'Hello from B' && m.from === 'peer');

    await waitFor('unmarked', 10, async () => (await copies()).length === 2);
    check((await copies()).at(-1)?.forwarded === undefined, 'nor on theirs');

    // Our own words: no box, no mark.
    await field(a.page).fill('My own words');
    await field(a.page).press('Enter');

    const mine = (await last(a.page))[0];

    await openForward(a.page, mine.id);

    const box = forwardWindow(a.page).getByRole('checkbox', { name: 'Show as forwarded' });

    check(!await box.isVisible(), 'our own text: no Show as forwarded');
    await sendForward(a.page, ['Peer']);
    await waitFor('own forward', 10, async () => (await messages(b.page)).filter(m => m.text === 'My own words')
      .length === 2);
    check((await messages(a.page)).filter(m => m.text === 'My own words').length === 2, 'ours: sent twice');

    const own = (await messages(b.page)).filter(m => m.text === 'My own words');

    check(own.every(m => m.forwarded === undefined), 'our own text forwarded is not marked');

    // The file back to the contact who sent it: no copy, not sent again.
    await forward(a.page, file.id, ['Peer']);
    await waitFor('our file', 10, async () => (await last(a.page))[0].name === 'notes.txt');

    const ourFile = (await last(a.page))[0];

    const fileMarked = ourFile.name === 'notes.txt' && ourFile.forwarded === true && ourFile.from === 'me';

    check(fileMarked, 'ours: the file, marked');
    await waitFor('our file sent', 20, async () => (await last(a.page))[0].status === DONE);
    check(await contentOf(a.page, 'manual', ourFile.id) === await contentOf(a.page, 'manual', file.id)
      && await contentOf(a.page, 'manual', file.id) !== null, 'it points to the same content: nothing copied');
    await arrived(b.page, 'the file back', m => m.name === 'notes.txt' && m.from === 'peer' && m.status === DONE);

    const bFiles = (await messages(b.page)).filter(m => m.name === 'notes.txt');

    check(bFiles.at(-1).forwarded === true, 'theirs: the file comes marked');

    const theirCopy = await contentOf(b.page, 'manual', bFiles[0].id);

    const cameBack = await contentOf(b.page, 'manual', bFiles.at(-1).id);

    check(cameBack === theirCopy, 'they had it: it points to their own copy');

    // Voice and round video messages stay what they are.
    await forward(a.page, voice.id, ['Peer']);
    await forward(a.page, video.id, ['Peer']);
    await arrived(b.page, 'the voice message', m => m.name === 'voice.webm' && m.from === 'peer' && m.status === DONE);
    await arrived(b.page, 'the video message', m => m.name === 'video.webm' && m.from === 'peer' && m.status === DONE);

    const bVoice = (await messages(b.page)).find(m => m.name === 'voice.webm' && m.from === 'peer');
    const bVideo = (await messages(b.page)).find(m => m.name === 'video.webm' && m.from === 'peer');

    const voiceKept = bVoice.note?.type === 0 && bVoice.note.duration === 4000 && bVoice.forwarded === true;

    check(voiceKept, 'a voice message stays one, marked');
    check(bVideo.note?.type === 1 && bVideo.forwarded === true, 'a round video message too');

    // A live location goes as its last place, once.
    await forward(a.page, live.id, ['Peer']);

    const ourPlace = (await last(a.page))[0];

    check(ourPlace.kind === LOCATION && ourPlace.liveUntil === undefined && ourPlace.forwarded === true
      && ourPlace.lat === live.lat && ourPlace.lng === live.lng, 'a live location goes as a one-time place, marked');
    await arrived(b.page, 'the place', m => m.kind === LOCATION && m.from === 'peer');

    const bPlace = (await messages(b.page)).find(m => m.kind === LOCATION && m.from === 'peer');

    check(bPlace.liveUntil === undefined && bPlace.forwarded === true, 'theirs: one-time, marked');

    // From another chat: the window opens the chat it went to.
    await a.page.getByRole('button', { name: 'Contacts', exact: true }).click();
    await a.page.getByRole('dialog').getByRole('button', { name: 'Ann Lee' }).click();
    await forward(a.page, 'p.ann1', ['Peer']);

    const lastShown = await a.page.locator('[data-id]').last().innerText();

    check(lastShown.includes('From Ann'), 'sent to one contact, their chat opens');
    await arrived(b.page, 'Ann\'s text', m => m.text === 'From Ann');
    check((await messages(b.page)).find(m => m.text === 'From Ann').forwarded === true, 'a text from another chat');

    if (shots) {
      await b.page.locator('[data-id]').last().scrollIntoViewIfNeeded();
      await shot(b.page, 'desktop-received');
      await shot(a.page, 'desktop-sent');
    }

    // Kept after a reload, once saved.
    await run(a.page, `
      const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
      await historySaver.flush();
    `);
    await a.page.reload();
    await a.page.getByRole('button', { name: 'Settings' }).waitFor();
    await waitFor('saved chat', 15, async () => (await messages(a.page)).length > 5);

    const saved = (await messages(a.page)).filter(m => m.forwarded);

    check(saved.length === 6, `the marks are saved (${saved.length} of 6)`);
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

// The bubbles and the window drawn on one device, from messages put in the chat.
const drawn = async (label, type, device) => {
  section(`Drawn: ${label}`);

  const a = await user(type, label, device);
  const { page } = a;

  try {
    const people = [
      ['manual', 'Peer'],
      ['ann', 'Ann Lee'],
      ['ben', 'Ben Carter'],
      ['carla', 'Carla Díaz'],
      ['dan', 'Dan', true],
    ];

    for (const [id, name, blocked] of people) {
      await addContact(page, id, name, blocked);
    }

    await run(page, `${MODULES}
      const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');
      const doc = new Blob(['notes '.repeat(400)], { type: 'text/plain' });
      const file = (id, from, name, mime, extra = {}) => store.dispatch(chat.fileAdded({ key: 'manual', file: {
        id, from, name, size: doc.size, mime, url: URL.createObjectURL(doc), transferred: doc.size, status: 1,
        at: Date.now(), ...extra } }));
      store.dispatch(manual.connected([]));
      store.dispatch(ui.conversationSelected('manual'));
      store.dispatch(chat.peerTextReceived({ key: 'manual', id: 'p.t1', text: 'Did you see this? The concert '
        + 'moved to Saturday, same place.', forwarded: true }));
      store.dispatch(chat.messageQueued({ key: 'manual', id: 't2', text: 'Passing this on from Ann',
        forwarded: true }));
      store.dispatch(chat.messageQueued({ key: 'manual', id: 't3', text: 'Thanks!' }));
      store.dispatch(chat.changesDelivered({ key: 'manual', signals: [{ t: 0, id: 't2' }] }));
      store.dispatch(chat.changesDelivered({ key: 'manual', signals: [{ t: 0, id: 't3' }] }));
      file('p.f1', 'peer', 'tickets.txt', 'text/plain', { forwarded: true, caption: 'Both tickets' });
      file('p.v1', 'peer', 'voice.webm', 'audio/webm', { forwarded: true,
        note: { type: 0, duration: 7000, wave: Array.from({ length: 40 }, (_, i) => (i * 7) % 32) } });
      file('f2', 'me', 'video.webm', 'video/webm', { forwarded: true, note: { type: 1, duration: 4000 } });
      store.dispatch(chat.peerLocationReceived({ key: 'manual', message: { kind: 2, id: 'p.l1', from: 'peer',
        lat: 40.4093, lng: 49.8671, accuracy: 10, at: Date.now(), forwarded: true } }));
    `);
    await bubble(page, 'p.l1').waitFor();
    await bubble(page, 'p.l1').scrollIntoViewIfNeeded();
    check(await page.getByText('Forwarded', { exact: true }).count() === 6, `${label}: every forwarded one says so`);
    check(!await bubble(page, 't3').getByText('Forwarded').isVisible(), `${label}: the others don't`);

    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

    check(fits, `${label}: nothing wider than the screen`);
    await shot(page, `${label}-bubbles`);
    await page.locator('[data-id]').first().scrollIntoViewIfNeeded();
    await shot(page, `${label}-bubbles-top`);

    if (device.isMobile) {
      await bubble(page, 'p.t1').tap();
    } else {
      await bubble(page, 'p.t1').click({ button: 'right' });
    }

    await page.getByRole('menuitem', { name: 'Forward', exact: true }).click();
    await forwardWindow(page).waitFor();
    await forwardWindow(page).locator('label', { hasText: 'Ben Carter' }).click();
    await forwardWindow(page).locator('label', { hasText: 'Peer' }).click();
    await forwardWindow(page).getByRole('textbox', { name: 'Add a note…' }).fill('Are you going?');
    check(
      await page.evaluate(() => {
        const box = document.querySelector('dialog [class*="card"]')?.getBoundingClientRect()
          ?? document.querySelector('dialog').getBoundingClientRect();

        return box.left >= 0 && box.right <= window.innerWidth;
      }),
      `${label}: the window fits the screen`,
    );
    await shot(page, `${label}-window`);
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
  'drawn computer': () => drawn('desktop', chromium, { width: 1280, height: 800 }),
});
