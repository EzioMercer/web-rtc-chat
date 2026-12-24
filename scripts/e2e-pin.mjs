// Pinning messages: two browsers connected by hand-copied codes (the manual connection stands in for a contact, as in
// e2e-edit, so the chat is saved). Pin in the menu where it can be (not on ours that hasn't left, ◷), its question
// with "Also pin for everyone" only where it can go to both (✓✓, theirs); ours on its way (✓) pinned here only, without
// asking. Our own pins and the shared ones, shown together under the header, each once, newest first, "1 of 2"; a tap
// going to the message and the bar moving on; Pin for everyone for one pinned here only; their unpin leaving ours;
// Unpin asking only for a shared pin, the box deciding whether it is sent; a change lost on the way sent again and
// confirmed; Delete for everyone taking the pin on both sides; kept after a reload; a backup restored on another
// device bringing both lists back without the change still to send. Chromium with Chromium, then
// Chromium with WebKit (Firefox can't connect to another browser in the cloud container). Then the bar, the menu and
// the question drawn on an iPhone, an Android phone, a computer and in Arabic, with screenshots if a folder is given.
//   npm run e2e -- pin [--shots=folder]
import { join } from 'node:path';
import { chromium, devices, webkit } from 'playwright';
import { pause } from './lib/pause.mjs';
import { connect } from './lib/connect.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { run } from './lib/run.mjs';
import { createIdentity } from './lib/createIdentity.mjs';
import { shot } from './lib/shot.mjs';
import { openApp } from './lib/openApp.mjs';
import { addContact } from './lib/addContact.mjs';
import { mute } from './lib/mute.mjs';
import { unmute } from './lib/unmute.mjs';
import { showManual } from './lib/showManual.mjs';
import { sendPendingIn } from './lib/sendPendingIn.mjs';
import { sendText } from './lib/sendText.mjs';
import { messages } from './lib/messages.mjs';
import { saveHistory } from './lib/saveHistory.mjs';
import { runParts } from './lib/runParts.mjs';
import { tempDir } from './lib/tempDir.mjs';
import { report } from './report.mjs';

const KEY = 'manual';

const { check, section } = report;

// `device`: a viewport, or one of Playwright's phones. `locale`: the device's language.
const user = (type, name, device = { width: 1000, height: 800 }, locale = 'en-US') => openApp(type, name, {
  device: device.width ? { viewport: device, deviceScaleFactor: 2 } : device,
  locale,
});

const pins = page => run(page, `
  return store.getState().chat.manual?.pins ?? {};
`);

const find = async (page, test) => (await messages(page)).find(test);

const byText = (page, text) => find(page, m => m.text === text);

const arrived = (page, test, what) => waitFor(what, 15, async () => Boolean(await find(page, test)));

const dispatchChat = (page, name, payload) => run(page, `
  store.dispatch(chat[a.name](a.payload));
`, { name, payload });

const bubble = (page, id) => page.locator(`[data-id="${id}"]`);

const menuItems = async (page, id) => {
  await bubble(page, id).click({ button: 'right' });

  const items = await page.locator('[role="menu"] > [role="menuitem"]').allInnerTexts();

  await page.keyboard.press('Escape');

  return items;
};

const fromMenu = async (page, id, item) => {
  await bubble(page, id).click({ button: 'right' });
  await page.getByRole('menuitem', { name: item, exact: true }).click();
};

const dialog = page => page.getByRole('alertdialog');

// Answers the open pin or unpin question: the box ticked or not, then its button.
const answer = async (page, everyone, button) => {
  const box = dialog(page).getByRole('checkbox');

  if (everyone) {
    await box.check();
  }

  await dialog(page).getByRole('button', { name: button, exact: true }).click();
};

// The bar under the header: its title and the message shown, or null.
const bar = page => page.getByRole('button', { name: /^Pinned message/ });

const barText = async (page) => {
  const element = bar(page);

  return await element.count() ? (await element.innerText()).replace(/\s+/g, ' ').trim() : null;
};

const sameList = (list, ids) => JSON.stringify([...list ?? []].sort()) === JSON.stringify([...ids].sort());

const pair = async (typeB, nameB) => {
  section(`Chromium and ${nameB}: pinning`);

  const a = await user(chromium, 'A');
  const b = await user(typeB, nameB);

  try {
    await createIdentity(a.page);
    await createIdentity(b.page);
    await connect(a.page, b.page);
    await addContact(a.page, { id: 'manual', name: 'Peer' });
    await addContact(b.page, { id: 'manual', name: 'Peer' });

    for (const text of ['one', 'two', 'three']) {
      await sendText(a.page, text);
    }

    await sendText(b.page, 'four');
    check(await arrived(b.page, m => m.text === 'three', 'A\'s texts'), 'B gets A\'s texts');
    check(await arrived(a.page, m => m.text === 'four', 'B\'s text'), 'A gets B\'s text');
    await waitFor('confirmed', 5, async () => (await messages(a.page)).every(m => !m.pending));

    const one = (await byText(a.page, 'one')).id;
    const two = (await byText(a.page, 'two')).id;
    const three = (await byText(a.page, 'three')).id;
    const four = (await byText(b.page, 'four')).id;

    section(`Chromium and ${nameB}: the menu and the question`);
    check((await menuItems(a.page, one)).join() === 'Reply,Edit,Forward,Copy text,Pin,Select,Delete', 'ours ✓✓: Pin');
    check((await menuItems(b.page, `p.${one}`)).includes('Pin'), 'theirs: Pin');
    await dispatchChat(a.page, 'messageQueued', { key: KEY, id: 'waiting1', text: 'not sent yet' });
    check(!(await menuItems(a.page, 'waiting1')).includes('Pin'), 'ours that hasn\'t left (◷): no Pin');
    await dispatchChat(a.page, 'messagesSent', { key: KEY, ids: ['waiting1'] });
    await fromMenu(a.page, 'waiting1', 'Pin');
    await pause(300);
    check(await dialog(a.page).count() === 0, 'ours on its way (✓): pinned without asking');
    check(sameList((await pins(a.page)).mine, ['waiting1']) && !(await pins(a.page)).sending, 'only here');
    await dispatchChat(a.page, 'messageUnpinned', { key: KEY, id: 'waiting1', everyone: false });
    await dispatchChat(a.page, 'messageDeleted', { key: KEY, id: 'waiting1' });

    await fromMenu(a.page, one, 'Pin');

    const question = await dialog(a.page).innerText();

    check(
      question.includes('Pin message?') && question.includes('It is pinned only on this device.')
      && question.includes('Also pin for everyone'),
      'Pin asks, with Also pin for everyone',
    );
    await answer(a.page, false, 'Pin');
    await waitFor('the bar', 5, async () => (await barText(a.page)) !== null);
    check(await barText(a.page) === 'Pinned message one', `the bar shows it (${await barText(a.page)})`);
    check(sameList((await pins(a.page)).mine, [one]) && !(await pins(a.page)).sending, 'in our own pins, not sent');
    await pause(500);
    check(await barText(b.page) === null, 'nothing pinned on B');

    section(`Chromium and ${nameB}: for everyone`);
    check(
      (await menuItems(a.page, one)).join() === 'Reply,Edit,Forward,Copy text,Unpin,Pin for everyone,Select,Delete',
      'pinned here only: Unpin and Pin for everyone',
    );
    await fromMenu(a.page, one, 'Pin for everyone');
    check(await waitFor('B pinned', 10, async () => (await barText(b.page)) === 'Pinned message one'), 'B shows it');
    check(sameList((await pins(b.page)).shared, [`p.${one}`]), 'in B\'s shared pins');
    check(await waitFor('confirmed', 5, async () => !(await pins(a.page)).sending), 'A\'s change confirmed');
    check(await barText(a.page) === 'Pinned message one', 'still once on A');

    await fromMenu(b.page, four, 'Pin');
    await answer(b.page, true, 'Pin');
    check(
      await waitFor('A pinned four', 10, async () => (await barText(a.page)) === 'Pinned message 1 of 2 four'),
      `A: both, the newest first (${await barText(a.page)})`,
    );
    await shot(a.page, `${nameB}-1-two-pins`);

    section(`Chromium and ${nameB}: their unpin`);
    await fromMenu(b.page, `p.${one}`, 'Unpin');
    check((await dialog(b.page).innerText()).includes('Also unpin for everyone'), 'Unpin of a shared pin asks');
    await answer(b.page, true, 'Unpin');
    check(await waitFor('A unpinned', 10, async () => (await pins(a.page)).shared?.length === 1), 'A gets it');
    check(sameList((await pins(a.page)).mine, [one]), 'ours alone stays');
    check(await barText(a.page) === 'Pinned message 1 of 2 four', 'so both still show on A');

    section(`Chromium and ${nameB}: the bar`);
    await bar(a.page).click();
    check(
      await waitFor('next', 3, async () => (await barText(a.page)) === 'Pinned message 2 of 2 one'),
      'a tap moves on',
    );
    await bar(a.page).click();
    check(await waitFor('back', 3, async () => (await barText(a.page)) === 'Pinned message 1 of 2 four'), 'and back');
    check(await a.page.getByRole('button', { name: 'Unpin', exact: true }).count() === 0, 'the bar has no Unpin');
    await fromMenu(a.page, `p.${four}`, 'Unpin');
    check((await dialog(a.page).innerText()).includes('Also unpin for everyone'), 'Unpin of their shared pin asks');
    await answer(a.page, false, 'Unpin');
    check(await waitFor('unpinned', 3, async () => (await barText(a.page)) === 'Pinned message one'), 'gone from A');
    await pause(500);
    check(!(await pins(a.page)).sending && sameList((await pins(b.page)).shared, [four]), 'B keeps it');
    await fromMenu(a.page, one, 'Unpin');
    await pause(300);
    check(await dialog(a.page).count() === 0 && await barText(a.page) === null, 'our own pin goes without asking');

    section(`Chromium and ${nameB}: lost on the way`);
    await mute(a.page);
    await fromMenu(a.page, two, 'Pin');
    await answer(a.page, true, 'Pin');
    await pause(500);
    check(sameList((await pins(a.page)).sending?.map(change => change.id), [two]), 'the change waits');
    check(!(await pins(b.page)).shared?.includes(`p.${two}`), 'B didn\'t get it');
    await unmute(a.page);
    await sendPendingIn(a.page);
    check(
      await waitFor('B got it', 10, async () => Boolean((await pins(b.page)).shared?.includes(`p.${two}`))),
      'sent again: B pins it',
    );
    check(await waitFor('confirmed', 5, async () => !(await pins(a.page)).sending), 'and confirms it');

    section(`Chromium and ${nameB}: deleted`);
    await fromMenu(a.page, two, 'Delete');
    await dialog(a.page).getByRole('checkbox', { name: 'Delete for everyone' }).check();
    await dialog(a.page).getByRole('button', { name: 'Delete', exact: true }).click();
    check(
      await waitFor('B unpinned', 10, async () => !(await pins(b.page)).shared?.includes(`p.${two}`)),
      'Delete for everyone takes the pin on both sides',
    );
    check(!(await pins(a.page)).shared?.includes(two), 'and here');

    section(`Chromium and ${nameB}: after a reload`);
    await fromMenu(a.page, one, 'Pin');
    await answer(a.page, false, 'Pin');
    await fromMenu(b.page, `p.${three}`, 'Pin');
    await answer(b.page, true, 'Pin');
    await waitFor('A pinned three', 10, async () => Boolean((await pins(a.page)).shared?.includes(three)));
    await saveHistory(a.page);
    await a.page.reload();
    await a.page.getByRole('button', { name: 'Settings' }).waitFor();
    await waitFor('history', 10, async () => (await byText(a.page, 'one')) !== undefined);
    check(
      sameList((await pins(a.page)).mine, [one]) && sameList((await pins(a.page)).shared, [three]),
      'both lists kept',
    );
    await showManual(a.page);
    await bubble(a.page, one).waitFor();
    check(await barText(a.page) === 'Pinned message 1 of 2 three', `and the bar (${await barText(a.page)})`);
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

// The bar, the menu and the question on a phone or computer, one browser: our messages confirmed by hand.
const drawn = async (label, engine, device, locale = 'en-US') => {
  section(`Drawn: ${label}`);

  const a = await user(engine, label, device, locale);
  const arabic = locale.startsWith('ar');

  try {
    await createIdentity(a.page, { arabic });

    await addContact(a.page, { id: 'manual', name: 'Peer' });

    const texts = arabic
      ? ['نلتقي غدًا عند الساعة الخامسة قرب الحديقة', 'حسنًا، سأحضر الخريطة', 'العنوان: شارع النخيل ١٢']
      : ['Meet tomorrow at 5 near the park', 'OK, I will bring the map', 'The address: 12 Palm Street, gate B'];

    await dispatchChat(a.page, 'messageQueued', { key: KEY, id: 'one', text: texts[0] });
    await dispatchChat(a.page, 'changesDelivered', {
      key: KEY,
      signals: [{ t: 0, id: 'one' }],
    });
    await dispatchChat(a.page, 'peerTextReceived', { key: KEY, id: 'p.two', text: texts[1] });
    await dispatchChat(a.page, 'peerTextReceived', { key: KEY, id: 'p.three', text: texts[2] });
    await dispatchChat(a.page, 'messagePinned', { key: KEY, id: 'one', everyone: false });
    await dispatchChat(a.page, 'peerPinned', { key: KEY, id: 'p.three', on: true });
    await showManual(a.page);
    await bubble(a.page, 'one').waitFor();

    const wide = await a.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

    check(!wide, 'nothing wider than the screen');
    await shot(a.page, `drawn-${label}-1-bar`);

    const pinLabel = arabic ? 'تثبيت' : 'Pin';

    if (device.isMobile) {
      await bubble(a.page, 'p.two').tap();
    } else {
      await bubble(a.page, 'p.two').click({ button: 'right' });
    }

    // A tap's menu waits for a second tap first (see doubleTaps).
    await a.page.getByRole('menu').waitFor({ timeout: 3000 }).catch(() => undefined);
    check(await a.page.getByRole('menuitem', { name: pinLabel, exact: true }).isVisible(), 'the menu offers Pin');
    await shot(a.page, `drawn-${label}-2-menu`);
    await a.page.getByRole('menuitem', { name: pinLabel, exact: true }).click();
    await dialog(a.page).getByRole('checkbox').check();
    await shot(a.page, `drawn-${label}-3-question`);
    await dialog(a.page).getByRole('button', { name: pinLabel, exact: true }).click();
    await waitFor('three pins', 5, async () => (await pins(a.page)).shared?.length === 2);
    await shot(a.page, `drawn-${label}-4-three-pins`);

    // Six pins: a line for each, in a window of four that slides with the one shown, so it is always inside: in the
    // middle, lines cut at both edges; flush at the strip's ends.
    for (const n of [4, 5, 6]) {
      const id = `p.more${n}`;

      await dispatchChat(a.page, 'peerTextReceived', { key: KEY, id, text: arabic ? `رسالة ${n}` : `Message ${n}` });
      await dispatchChat(a.page, 'messagePinned', { key: KEY, id, everyone: false });
    }

    const lines = a.page.locator('[class*="strip"] > span');

    // Which line is lit, and whether it is inside the window (within a pixel), once the strip has stopped.
    const lit = () => a.page.evaluate(() => {
      const window = document.querySelector('[class*="marks"]');
      const spans = [...window.querySelectorAll('[class*="strip"] > span')];
      const index = spans.findIndex(span => span.className.includes('current'));
      const outer = window.getBoundingClientRect();
      const line = spans[index].getBoundingClientRect();

      // A line cut by an edge: partly inside, partly beyond it.
      const cut = edge => spans.some((span) => {
        const box = span.getBoundingClientRect();

        return box.top < edge - 1 && box.bottom > edge + 1;
      });

      return {
        index,
        inside: line.top >= outer.top - 1 && line.bottom <= outer.bottom + 1,
        height: outer.height,
        cut: `${cut(outer.top) ? 'top' : ''}${cut(outer.bottom) ? 'bottom' : ''}` || 'none',
      };
    });

    const tap = () => a.page.locator('[class*="marks"] + button').click();

    await waitFor('six pins', 5, async () => (await pins(a.page)).mine?.length === 4);

    const first = await lit();

    check(await lines.count() === 6 && first.index === 0 && first.inside, 'six pins: six lines, the first lit');
    check(first.height < 40, `the window is four lines high (${first.height}px)`);

    const seen = [];

    for (let i = 0; i < 6; i++) {
      await tap();
      await pause(400);
      seen.push(await lit());
    }

    check(seen.map(state => state.index).join() === '1,2,3,4,5,0', 'each tap lights the next line, then the first');
    check(seen.every(state => state.inside), 'the lit line is always inside the window');

    const cuts = seen.map(state => state.cut).join();

    check(
      cuts === 'none,topbottom,topbottom,none,none,none' && first.cut === 'none',
      `lines cut at both edges in the middle, none at the strip's ends (${cuts})`,
    );
    await tap();
    await tap();
    await tap();
    await tap();
    await pause(150);
    await shot(a.page, `drawn-${label}-5-six-pins`);
  } finally {
    await a.browser.close();
  }
};

// A backup with our own pin, a shared one and a change still to send, restored on the setup screen of another browser.
const backup = async () => {
  section('Backup');

  const a = await user(chromium, 'A');
  const b = await user(chromium, 'B');

  try {
    await createIdentity(a.page);
    await addContact(a.page, { id: 'manual', name: 'Peer' });
    await dispatchChat(a.page, 'messageQueued', { key: KEY, id: 'one', text: 'one' });
    await dispatchChat(a.page, 'changesDelivered', {
      key: KEY,
      signals: [{ t: 0, id: 'one' }],
    });
    await dispatchChat(a.page, 'peerTextReceived', { key: KEY, id: 'p.two', text: 'two' });
    await dispatchChat(a.page, 'peerTextReceived', { key: KEY, id: 'p.three', text: 'three' });
    await dispatchChat(a.page, 'messagePinned', { key: KEY, id: 'one', everyone: false });
    await dispatchChat(a.page, 'peerPinned', { key: KEY, id: 'p.three', on: true });
    await dispatchChat(a.page, 'messagePinned', { key: KEY, id: 'p.two', everyone: true });
    await saveHistory(a.page);

    await a.page.getByRole('button', { name: 'Settings' }).click();
    await a.page.getByRole('button', { name: 'Chats and backup' }).click();
    await a.page.getByRole('button', { name: 'Back up' }).click();
    await a.page.getByRole('radio', { name: 'Text only' }).click();
    await a.page.getByLabel('Backup password').fill('pin password');
    await a.page.getByLabel('Repeat the password').fill('pin password');
    await a.page.waitForFunction(() => ![...document.querySelectorAll('button')]
      .find(button => button.textContent === 'Make backup')?.disabled);

    const [download] = await Promise.all([
      a.page.waitForEvent('download', { timeout: 60000 }),
      a.page.getByRole('button', { name: 'Make backup' }).click(),
    ]);
    const path = join(tempDir('pins'), 'pins.p2pchat');

    await download.saveAs(path);

    await b.page.getByRole('button', { name: 'Restore from a backup file' }).click();

    const restore = b.page.getByRole('dialog', { name: 'Restore a backup' });

    await restore.locator('input[type=file]').setInputFiles(path);
    await restore.getByLabel('Backup password').fill('pin password');
    await restore.getByRole('button', { name: 'Open' }).click();
    await restore.getByRole('checkbox').first().waitFor({ timeout: 30000 });
    await restore.getByText('No protection', { exact: true }).click();
    await restore.getByRole('button', { name: 'Restore', exact: true }).click();
    await restore.getByRole('button', { name: 'Done' }).waitFor({ timeout: 60000 });
    await waitFor('restored', 10, async () => (await messages(b.page)).length === 3);

    const restored = await pins(b.page);

    check(
      sameList(restored.mine, ['one']) && sameList(restored.shared, ['p.two', 'p.three']) && !restored.sending,
      `both lists come back, without the change to send (${JSON.stringify(restored)})`,
    );
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

await runParts({
  'pair chromium': () => pair(chromium, 'Chromium'),
  'pair webkit': () => pair(webkit, 'WebKit'),
  'backup': backup,
  'drawn iphone': () => drawn('iphone', webkit, devices['iPhone 13']),
  'drawn android': () => drawn('android', chromium, devices['Pixel 7']),
  'drawn computer': () => drawn('desktop', chromium, { width: 1280, height: 800 }),
  'drawn arabic': () => drawn('arabic', chromium, devices['Pixel 7'], 'ar'),
});
