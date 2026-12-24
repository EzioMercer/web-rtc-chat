// Selecting several messages: two browsers connected by hand-copied codes (the manual connection stands in for a
// contact, as in e2e-forward), and a contact on A that isn't connected. Selecting starts from the menu's Select and
// from a click beside a bubble; a click ticks and unticks (a file doesn't open meanwhile); X, Escape and the back
// button end it, the chat staying open; Copy writes plain text (each message's time with its difference to UTC and who
// wrote it, then what it holds); Forward sends them in their order with one note after them; Delete offers "Delete for
// everyone" only when each is ours, and then deletes them on both sides. Chromium with Chromium, then Chromium with
// WebKit. Then on an iPhone, an Android phone, a computer and in Arabic: a long press beside a bubble starts it, one on
// the bubble still opens its menu; the bar, the ticks and the Delete question drawn, with screenshots (and the copied
// text) if a folder is given.
//   npm run e2e -- pick [--shots=folder]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices, webkit } from 'playwright';
import { APP_URL, ORIGIN } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const SHOTS = process.argv[2] ?? null;

const { check, note, problem, section } = report;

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

  if (type === chromium) {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN });
  }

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

const messages = (page, key = 'manual') => run(page, `${MODULES}
  return (store.getState().chat.conversations[a] ?? []).filter(message => message.kind !== 3);
`, key);

const picking = page => run(page, `${MODULES}
  return store.getState().ui.picking;
`);

const idOf = async (page, test) => (await messages(page)).find(test)?.id;

const bubble = (page, id) => page.locator(`[data-id="${id}"]`);

// A message's line: the bubble's parent, as wide as the chat.
const row = (page, id) => bubble(page, id).locator('..');

const field = page => page.locator('form textarea');

const counter = (page, count) => page.getByText(`${count} selected`, { exact: true });

const send = async (page, words) => {
  await field(page).fill(words);
  await field(page).press('Enter');
};

// A click on the line beside the bubble, on the side away from it.
const clickBeside = async (page, id) => {
  const line = await row(page, id).boundingBox();
  const box = await bubble(page, id).boundingBox();
  const mine = box.x + box.width / 2 > line.x + line.width / 2;

  await page.mouse.click(mine ? line.x + 30 : line.x + line.width - 30, box.y + box.height / 2);
};

const menuSelect = async (page, id) => {
  await bubble(page, id).scrollIntoViewIfNeeded();
  await bubble(page, id).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Select', exact: true }).click();
};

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

    await send(b.page, 'One from B');
    await waitFor('B\'s text', 20, async () => (await idOf(a.page, m => m.text === 'One from B')) !== undefined);
    await send(a.page, 'Two from A');
    await send(a.page, 'Three from A\nwith a second line');
    await b.page.locator('form input[type=file]').setInputFiles([
      { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('notes '.repeat(300)) },
    ]);
    await b.page.getByRole('dialog').getByRole('button', { name: 'Send', exact: true }).click();
    await waitFor('B\'s file', 20, async () => (await messages(a.page)).some(m => m.name === 'notes.txt'
      && m.status === 1));
    await waitFor('A\'s texts delivered', 20, async () => (await messages(a.page))
      .filter(m => m.from === 'me' && m.kind === 0).every(m => !m.pending));

    const one = await idOf(a.page, m => m.text === 'One from B');
    const two = await idOf(a.page, m => m.text === 'Two from A');
    const three = await idOf(a.page, m => m.text?.startsWith('Three'));
    const notes = await idOf(a.page, m => m.name === 'notes.txt');
    const { page } = a;

    // From the menu, then ticking and unticking; a file doesn't open while selecting.
    await menuSelect(page, two);
    check(await counter(page, 1).isVisible(), 'the menu\'s Select starts it with that message');
    check(!await page.getByRole('button', { name: 'Audio call' }).isVisible(), 'the bar takes the header\'s place');
    check(await bubble(page, two).getAttribute('aria-checked') === 'true', 'it is ticked');

    const tabs = a.context.pages().length;
    let downloaded = false;

    page.once('download', () => {
      downloaded = true;
    });

    const name = await bubble(page, notes).getByText('notes.txt').boundingBox();

    // By its place on the screen: nothing in the bubble takes a click itself now.
    await page.mouse.click(name.x + name.width / 2, name.y + name.height / 2);
    await pause(500);
    check(await counter(page, 2).isVisible(), 'a click on a file ticks it');
    check(a.context.pages().length === tabs && !downloaded, 'and doesn\'t open or download it');
    await bubble(page, one).click();
    check(await counter(page, 3).isVisible(), 'a click on a text ticks it');
    await bubble(page, notes).click();
    check(await counter(page, 2).isVisible(), 'a second click unticks it');
    check(await page.getByRole('menu').count() === 0, 'no menu opens meanwhile');
    check(await page.locator('form').isVisible(), 'the composer stays');

    if (shots) {
      await shot(page, 'pair-picking');
    }

    await page.getByRole('button', { name: 'Clear selection' }).click();
    check(await picking(page) === null, 'X ends it');
    check(await page.getByRole('button', { name: 'Audio call' }).isVisible(), 'and the header comes back');

    // A click beside a bubble starts it; Escape ends it; so does the back button, the chat staying open.
    await clickBeside(page, one);
    check(await counter(page, 1).isVisible(), 'a click beside a bubble starts it');
    check((await picking(page))?.ids.join() === one, 'with that message');
    await page.keyboard.press('Escape');
    check(await picking(page) === null, 'Escape ends it');
    await menuSelect(page, one);
    await page.goBack();
    await waitFor('back ending the selection', 5, async () => await picking(page) === null);
    check(await page.getByRole('button', { name: 'Audio call' }).isVisible(), 'back ends it and the chat stays open');
    await bubble(page, one).click({ button: 'right' });
    check(await page.getByRole('menuitem', { name: 'Select', exact: true }).isVisible(), 'the menu opens again after');
    await page.keyboard.press('Escape');

    // Copy: plain text in the chat's order (the file came last), whatever order they were ticked in.
    await menuSelect(page, three);
    await bubble(page, notes).click();
    await bubble(page, one).click();
    await page.getByRole('button', { name: 'Copy', exact: true }).click();
    check(await picking(page) === null, 'Copy ends it');

    const copied = await page.evaluate(() => navigator.clipboard.readText());

    if (shots) {
      writeFileSync(`${SHOTS}/copied.txt`, copied);
    }

    const head = name => new RegExp(`^\\[\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d [+-]\\d\\d:\\d\\d\\] ${name}:$`);

    const [first, second, third, ...more] = copied.split('\n\n').map(block => block.split('\n'));

    check(third && !more.length, `three messages copied (${JSON.stringify(copied)})`);
    check(head('Peer').test(first?.[0]) && first?.[1] === 'One from B', 'theirs first, with the time and name');
    check(head('Me').test(second?.[0]), 'ours as "Me" with no profile name');
    check(second?.slice(1).join('\n') === 'Three from A\nwith a second line', 'its lines kept');
    check(head('Peer').test(third?.[0]) && /^\[File: notes\.txt, .+\]$/.test(third?.[1] ?? ''), 'the file last, in brackets with its size');

    // Delete: "Delete for everyone" only when each is ours.
    await menuSelect(page, one);
    await bubble(page, two).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();

    const question = page.getByRole('alertdialog');
    const everyoneBox = question.getByRole('checkbox', { name: 'Delete for everyone' });

    await question.waitFor();
    check(await question.getByText('Delete 2 messages?').isVisible(), 'the question says how many');
    check(!await everyoneBox.isVisible(), 'no Delete for everyone with one of theirs');
    await page.getByRole('button', { name: 'Cancel' }).click();
    check((await picking(page))?.ids.length === 2, 'Cancel keeps the selection');
    await bubble(page, one).click();
    await bubble(page, three).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await everyoneBox.check();

    if (shots) {
      await shot(page, 'pair-delete-everyone');
    }

    await question.getByRole('button', { name: 'Delete', exact: true }).click();
    check(await picking(page) === null, 'deleting ends it');
    await waitFor('ours deleted on A', 5, async () => !(await messages(page)).some(m => [two, three].includes(m.id)));
    await waitFor('ours deleted on B', 15, async () => !(await messages(b.page))
      .some(m => m.text === 'Two from A' || m.text?.startsWith('Three')));
    check((await messages(b.page)).some(m => m.text === 'One from B'), 'B keeps its own');

    // Forward: in the chat's order to Ann, the note once after them (her chat opens, which ends the manual
    // connection: last).
    await send(page, 'Four from A');
    await waitFor('A\'s fourth text', 5, async () => (await idOf(page, m => m.text === 'Four from A')) !== undefined);

    const four = await idOf(page, m => m.text === 'Four from A');

    await menuSelect(page, four);
    await bubble(page, notes).click();
    await bubble(page, one).click();
    await page.getByRole('button', { name: 'Forward', exact: true }).click();

    const dialog = page.getByRole('dialog');

    const markBox = dialog.getByRole('checkbox', { name: 'Show as forwarded' });

    check(await markBox.isVisible(), 'Show as forwarded is offered (two are theirs)');
    await dialog.locator('label', { hasText: 'Ann Lee' }).click();
    await dialog.getByRole('textbox', { name: 'Add a note…' }).fill('See these');

    if (shots) {
      await shot(page, 'pair-forward');
    }

    await dialog.getByRole('button', { name: 'Send', exact: true }).click();
    await dialog.waitFor({ state: 'detached' });
    check(await picking(page) === null, 'sending ends it');
    await waitFor('the forwarded messages', 10, async () => (await messages(page, 'ann')).length >= 4);

    const sent = (await messages(page, 'ann')).slice(-4);

    check(sent[0]?.text === 'One from B' && sent[0]?.forwarded === true, 'theirs first, marked forwarded');
    check(sent[1]?.name === 'notes.txt' && sent[1]?.forwarded === true, 'the file next');
    check(sent[2]?.text === 'Four from A' && !sent[2]?.forwarded, 'ours after them, never marked');
    check(sent[3]?.text === 'See these', 'the note once, last');
    // Delete for me, theirs and the file, back in B's chat: gone here only.
    await run(page, `${MODULES}
      const { selectConversation } = await import('/web-rtc-chat/src/store/thunks/chat/selectConversation.ts');
      store.dispatch(selectConversation('manual'));
    `);
    await menuSelect(page, one);
    await bubble(page, notes).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await question.getByRole('button', { name: 'Delete', exact: true }).click();
    await waitFor('theirs deleted on A', 5, async () => !(await messages(page)).some(m => [one, notes].includes(m.id)));
    await pause(1000);
    check((await messages(b.page)).some(m => m.name === 'notes.txt'), 'B keeps them');
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

// Presses with a finger on a point for `ms`: pointer events as a phone sends them, then the click a short tap gets.
const press = (page, x, y, ms) => page.evaluate(async ({ px, py, wait }) => {
  const target = document.elementFromPoint(px, py);
  const at = { clientX: px, clientY: py };
  const kind = { pointerType: 'touch', isPrimary: true, pointerId: 7 };
  const init = { bubbles: true, cancelable: true, composed: true, ...kind, ...at };

  target.dispatchEvent(new PointerEvent('pointerdown', init));
  await new Promise(resolve => setTimeout(resolve, wait));
  target.dispatchEvent(new PointerEvent('pointerup', init));
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: px, clientY: py }));
}, { px: x, py: y, wait: ms });

const drawn = async (label, type, device, language = null) => {
  section(`Drawn: ${label}`);

  const a = await user(type, label, device);
  const { page } = a;
  const touch = Boolean(device.isMobile);

  try {
    await addContact(page, 'manual', language ? 'سارة' : 'Sara Lee');
    await run(page, `${MODULES}
      const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');
      const doc = new Blob(['notes '.repeat(400)], { type: 'text/plain' });
      store.dispatch(manual.connected([]));
      store.dispatch(ui.conversationSelected('manual'));
      const words = (ar, en) => (a ? ar : en);
      store.dispatch(chat.peerTextReceived({ key: 'manual', id: 'p.t1',
        text: words('هل رأيت هذا؟ الحفل انتقل إلى السبت.', 'Did you see this? The concert moved to Saturday.') }));
      store.dispatch(chat.messageQueued({ key: 'manual', id: 't2', text: words('نعم، سأذهب', 'Yes, I\\'m going') }));
      store.dispatch(chat.changesDelivered({ key: 'manual', signals: [{ t: 0, id: 't2' }] }));
      store.dispatch(chat.fileAdded({ key: 'manual', file: { id: 'p.f1', from: 'peer', name: 'tickets.txt',
        size: doc.size, mime: 'text/plain', url: URL.createObjectURL(doc), transferred: doc.size, status: 1,
        at: Date.now(), caption: words('التذكرتان', 'Both tickets') } }));
      store.dispatch(chat.messageQueued({ key: 'manual', id: 't3', text: words('شكرًا!', 'Thanks!') }));
      store.dispatch(chat.changesDelivered({ key: 'manual', signals: [{ t: 0, id: 't3' }] }));
      store.dispatch(chat.peerTextReceived({ key: 'manual', id: 'p.t4', text: words('أراك هناك', 'See you there') }));
      if (a) {
        const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');
        await store.dispatch(setLanguage(a));
      }
    `, language);
    await bubble(page, 'p.t4').waitFor();

    const line = await row(page, 'p.t1').boundingBox();
    const box = await bubble(page, 'p.t1').boundingBox();
    const rtl = language === 'ar';
    // Beside their bubble: on its right, or on its left in a right-to-left language.
    const beside = rtl ? line.x + 30 : line.x + line.width - 30;

    if (touch) {
      await press(page, (box.x + box.x + box.width) / 2, box.y + 4, 700);
      await pause(200);
      check(await picking(page) === null, `${label}: a long press on a text bubble doesn't select messages`);
      await page.keyboard.press('Escape');

      const file = await bubble(page, 'p.f1').boundingBox();

      await press(page, file.x + file.width - 8, file.y + 8, 700);
      check(await page.getByRole('menu').isVisible(), `${label}: a long press on a file's bubble opens its menu`);
      await page.mouse.click(5, 5);
      await press(page, beside, box.y + box.height / 2, 200);
      check(await picking(page) === null, `${label}: a short tap beside a bubble does nothing`);
      await press(page, beside, box.y + box.height / 2, 700);
    } else {
      await page.mouse.click(beside, box.y + box.height / 2);
    }

    await waitFor('selecting to start', 3, async () => (await picking(page))?.ids.length === 1);
    check((await picking(page))?.ids[0] === 'p.t1', `${label}: ${touch ? 'a long press' : 'a click'} beside it starts`);

    for (const id of ['p.f1', 't3']) {
      if (touch) {
        await bubble(page, id).tap();
      } else {
        await bubble(page, id).click();
      }
    }

    check((await picking(page))?.ids.length === 3, `${label}: taps tick more`);
    check(await page.getByRole('menu').count() === 0, `${label}: no menu opens`);

    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

    check(fits, `${label}: nothing wider than the screen`);
    await shot(page, `${label}-picking`);
    await page.getByRole('button', { name: language ? 'حذف' : 'Delete', exact: true }).click();
    await page.getByRole('alertdialog').waitFor();
    await shot(page, `${label}-delete`);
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
  'drawn arabic': () => drawn('arabic', chromium, devices['Pixel 7'], 'ar'),
});
