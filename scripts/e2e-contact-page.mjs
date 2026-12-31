// A contact's own page, in Chromium, Firefox and WebKit: opened from the chat's header (by keyboard too, the focus
// back on it after) and from a contact's menu, whichever chat is open; the picture, name, mood, when we were last
// connected, their own name where we call them something else, the description, the phone number spaced and to call,
// the birthday; nothing of what they didn't give; what can be done with them, in the menu beside the X, the page
// staying open and the focus back on the three dots, a renamed one shown at once, a deleted one closing it. On a
// phone: everything within the screen, also a long name, text twice as big and Arabic (mirrored, the number not). Its
// lists over years: all of it comes, in order, both ways, few drawn at once, nothing on screen moving by itself, and a
// month gone to from the name of another.
//   npm run e2e -- contact-page [--shots=folder]
import { chromium, firefox, webkit } from 'playwright';
import { addContact } from './lib/addContact.mjs';
import { newUser } from './lib/newUser.mjs';
import { run } from './lib/run.mjs';
import { runParts } from './lib/runParts.mjs';
import { saveHistory } from './lib/saveHistory.mjs';
import { shot } from './lib/shot.mjs';
import { SHOTS } from './lib/shots.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { report } from './report.mjs';

const { check, section } = report;

const WIDE = { width: 1000, height: 800 };
const PHONE = { width: 390, height: 760 };

const ANNA = {
  id: 'anna',
  name: 'Anna from work',
  firstName: 'Anna',
  lastName: 'Virtanen',
  mood: '🎨',
  phone: '+994501234567',
  about: 'Paints on Sundays.\nWrites back late.',
  birthday: '2001-02-28',
};

const open = (type, options = {}) => newUser(type, type.name(), {
  viewport: WIDE,
  locale: 'en-GB',
  deviceScaleFactor: SHOTS ? 2 : 1,
  ...options,
});

const select = (page, id) => run(page, 'store.dispatch(ui.conversationSelected(a));', id);

const pageOf = page => page.getByRole('dialog', { name: 'Contact info' });

const focusedText = page => page.evaluate(() => document.activeElement?.textContent ?? '');

// What stands beside each label of what they told us.
const facts = dialog => dialog.locator('dl > div').evaluateAll(rows => Object.fromEntries(rows.map(row => [
  row.querySelector('dt').textContent,
  row.querySelector('dd').textContent,
])));

const contents = async (type) => {
  section(`${type.name()}: what it shows`);

  const { browser, page } = await open(type);
  const dialog = pageOf(page);

  await addContact(page, ANNA);
  await addContact(page, { id: 'bob', name: '', firstName: 'Bob', verified: false, birthday: '--02-29' });
  await addContact(page, { id: 'carl', name: 'Carl' });
  await select(page, 'anna');

  const header = page.getByRole('main').getByRole('button', { name: 'Anna from work', exact: true });

  check(await page.getByRole('heading', { name: 'Anna from work' }).count() === 1, 'the chat\'s heading: the name');
  await header.focus();
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  check(await dialog.getByRole('heading', { name: 'Anna from work' }).count() === 1, 'the name we gave them');
  check(await dialog.getByText('🎨').isVisible(), 'their mood');
  check(await dialog.getByText('not connected').isVisible(), 'when we were connected');
  check(await dialog.getByText('Verified').isVisible(), 'verified');
  check(!await dialog.getByText('Blocked', { exact: true }).count(), 'not what they aren\'t');
  await waitFor('the number spaced', 10, async () => (await facts(dialog))['Phone number'] === '+994 50 123 45 67');

  const anna = await facts(dialog);

  check(
    JSON.stringify(anna) === JSON.stringify({
      'Their own name': 'Anna Virtanen',
      'Description': ANNA.about,
      'Phone number': '+994 50 123 45 67',
      'Birthday': '28 February 2001',
    }),
    `what they told us (${JSON.stringify(anna)})`,
  );
  check(
    await dialog.getByRole('link', { name: '+994 50 123 45 67' }).getAttribute('href') === 'tel:+994501234567',
    'the number can be called',
  );
  await shot(page, `${type.name()}-page`);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  check(await focusedText(page) === 'Anna from work', 'closed: the focus is back on the header');

  // The picture and the line under the name open it too.
  const box = await page.getByRole('main').getByText('not connected').boundingBox();

  await page.mouse.click(box.x + 5, box.y + box.height / 2);
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  check(true, 'a tap beside the name opens it');

  await select(page, 'bob');
  await page.getByRole('main').getByRole('button', { name: 'Bob', exact: true }).click();

  const bob = await facts(dialog);

  check(
    JSON.stringify(bob) === JSON.stringify({ Birthday: '29 February' }),
    `named by themselves: not said twice, a birthday without its year (${JSON.stringify(bob)})`,
  );
  check(!await dialog.getByText('Verified').count(), 'not verified: not said');
  await page.keyboard.press('Escape');
  await select(page, 'carl');
  await page.getByRole('main').getByRole('button', { name: 'Carl', exact: true }).click();
  await dialog.waitFor();
  check(!await dialog.locator('dl').count(), 'nothing told: no empty lines');
  await browser.close();
};

const actions = async (type) => {
  section(`${type.name()}: what it does`);

  const { browser, page } = await open(type);
  const dialog = pageOf(page);

  await addContact(page, ANNA);
  await addContact(page, { id: 'bob', name: 'Bob' });
  await run(page, `for (const key of ['anna', 'bob']) {
    store.dispatch(chat.peerTextReceived({ key, id: 'p.' + key, text: 'Hello' }));
  }`);
  await select(page, 'bob');

  // From the menu of a chat that isn't open.
  const options = page.getByRole('button', { name: 'Options for Anna from work' });

  await options.click();
  await page.getByRole('menuitem', { name: 'Contact info' }).click();
  await dialog.waitFor();
  check(
    await dialog.getByRole('heading', { name: 'Anna from work' }).count() === 1,
    'the menu\'s contact, not the open chat\'s',
  );
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  check(
    await options.evaluate(button => button === document.activeElement),
    'closed: the focus is back on the menu\'s button',
  );
  await options.click();
  await page.getByRole('menuitem', { name: 'Contact info' }).click();

  // The three dots beside the X, by keyboard.
  const more = dialog.getByRole('button', { name: /^Options for/ });
  const menu = page.getByRole('menu');

  const onMore = () => waitFor('the focus', 3, () => more.evaluate(button => button === document.activeElement));

  await more.focus();
  await page.keyboard.press('Enter');
  await menu.waitFor();

  const offered = (await menu.getByRole('menuitem').allTextContents()).join();

  check(
    offered === 'Rename,Add to favourites,Snooze,Archive,Delete chat,Block,Delete contact',
    `its menu: what can be done with them, not this page itself (${offered})`,
  );
  await shot(page, `${type.name()}-menu`);
  await page.keyboard.press('Escape');
  check(!await menu.count() && await dialog.isVisible() && await onMore(), 'Escape closes only the menu');

  const press = async (name) => {
    await more.focus();
    await page.keyboard.press('Enter');
    await menu.getByRole('menuitem', { name, exact: true }).focus();
    await page.keyboard.press('Enter');
  };

  // Their row in the list moves or goes meanwhile: the page stays, with the focus.
  for (const [on, off, mark] of [
    ['Add to favourites', 'Remove from favourites', 'Favourite'],
    ['Archive', 'Unarchive', 'Archived'],
  ]) {
    await press(on);
    check(
      await waitFor(mark, 3, () => dialog.getByRole('listitem').getByText(mark, { exact: true }).isVisible()),
      `${on}: said on the page`,
    );
    check(await onMore(), 'the focus is back on the three dots');
    await more.click();
    check(await menu.getByRole('menuitem', { name: off, exact: true }).count() === 1, `the menu then has ${off}`);
    await more.click();
    check(!await menu.count(), 'the three dots close it too');
  }

  await press('Unarchive');
  await press('Snooze');
  await page.getByRole('dialog', { name: /^Snooze/ }).getByRole('button', { name: '1 hour', exact: true }).click();
  check(
    await waitFor('snoozed', 3, () => dialog.getByRole('listitem').getByText(/^Snoozed until \d/).isVisible()),
    'Snooze: said on the page, until when',
  );
  check(await onMore(), 'the focus is back on the three dots');
  await press('End snooze');
  check(
    await waitFor('the end', 3, async () => !await dialog.getByRole('listitem').getByText(/^Snoozed/).count()),
    'End snooze: not said any more',
  );
  await press('Rename');

  const rename = page.getByRole('dialog', { name: 'Rename contact' });

  await rename.getByLabel('Name').fill('Anna V.');
  await page.keyboard.press('Enter');
  await rename.waitFor({ state: 'detached' });
  check(await dialog.getByRole('heading', { name: 'Anna V.' }).count() === 1, 'a new name shows at once');
  check(await onMore(), 'and the focus is back on the three dots');

  await press('Delete chat');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  check(await waitFor('the chat deleted', 3, () => run(page, 'return !store.getState().chat.anna?.messages.length;'))
    && await dialog.isVisible(), 'Delete chat leaves the page open');

  await press('Block');
  await page.getByRole('alertdialog').or(page.getByRole('dialog', { name: /^Block/ })).last()
    .getByRole('button', { name: 'Block', exact: true }).click();
  check(
    await waitFor('blocked', 3, () => dialog.getByRole('listitem').getByText('Blocked', { exact: true }).isVisible()),
    'Block: said on the page',
  );
  await shot(page, `${type.name()}-blocked`);

  await press('Delete contact');
  await page.getByRole('dialog', { name: 'Delete Anna V.?' }).getByRole('button', { name: 'Delete' }).click();
  check(
    await waitFor('closed', 3, async () => !await page.getByRole('dialog').count()),
    'a contact deleted: it closes',
  );
  check(await run(page, 'return store.getState().ui.selected;') === 'bob', 'the open chat stays open');
  await browser.close();
};

// Whatever sticks out of the window, or of the screen.
const tooWide = (page, title) => page.evaluate((name) => {
  const dialog = [...document.querySelectorAll('dialog')].find(one => one.getAttribute('aria-label') === name);
  const out = [...dialog.querySelectorAll('*')].filter((element) => {
    const { left, right } = element.getBoundingClientRect();

    return left < -1 || right > window.innerWidth + 1;
  });

  return document.documentElement.scrollWidth > window.innerWidth
    ? ['the page']
    : out.map(({ className }) => className);
}, title);

const phone = async (type) => {
  section(`${type.name()}: on a phone`);

  const { browser, page } = await open(type, { viewport: PHONE });

  await addContact(page, { ...ANNA, name: `${'Wolfeschlegelsteinhausen'.repeat(2)} von der Post` });
  await select(page, 'anna');

  const header = page.getByRole('main').getByRole('button', { name: /^Wolfe/ });
  const place = await header.evaluate(button => button.closest('div').parentElement.getBoundingClientRect().toJSON());

  check(place.height >= 44, `the header is high enough for a finger (${place.height})`);
  check(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    'a long name is cut there',
  );
  await shot(page, `${type.name()}-header`);
  await header.click();
  await pageOf(page).waitFor();
  check(!(await tooWide(page, 'Contact info')).length, `within the screen (${await tooWide(page, 'Contact info')})`);
  await shot(page, `${type.name()}-phone`);

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  check(!(await tooWide(page, 'Contact info')).length, `text twice as big (${await tooWide(page, 'Contact info')})`);
  await shot(page, `${type.name()}-phone-big`);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });

  await run(page, `
    const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');

    await store.dispatch(setLanguage('ar'));
  `);

  const title = 'معلومات جهة الاتصال';
  const number = page.getByRole('dialog', { name: title }).getByRole('link');

  await number.waitFor();
  await waitFor('the number', 10, async () => (await number.innerText()).includes(' '));

  // Where the words themselves end, not their box.
  const ends = await number.evaluate((link) => {
    const list = link.closest('dl');

    return [...list.querySelectorAll('dd')].map((value) => {
      const words = document.createRange();

      words.selectNodeContents(value);

      return Math.round(value.getBoundingClientRect().right - words.getBoundingClientRect().right);
    });
  });

  check(ends.length === 4 && ends.every(end => end < 2), `Arabic: each under its label, at the right (${ends})`);
  check(await number.evaluate(link => getComputedStyle(link).direction) === 'ltr', 'the number left to right');
  check(!(await tooWide(page, title)).length, 'Arabic: within the screen');
  await shot(page, `${type.name()}-phone-arabic`);

  // The lists too, also with text twice as big.
  await film(page);
  await talk(page);

  const tabs = page.getByRole('dialog', { name: title }).getByRole('tab');

  for (const size of ['', '200%']) {
    await page.evaluate((fontSize) => {
      document.documentElement.style.fontSize = fontSize;
    }, size);

    for (const [i, name] of ['media', 'files', 'voice', 'links'].entries()) {
      await tabs.nth(i).click();
      await waitFor(name, 5, async () => await lines(page.getByRole('dialog', { name: title })).count() > 1);

      const out = await tooWide(page, title);
      const spills = await page.getByRole('dialog', { name: title }).getByRole('heading', { name: title })
        .evaluate(({ parentElement: header }) => header.scrollHeight - header.clientHeight);

      check(!out.length, `Arabic${size && ', text twice as big'}: ${name} within the screen (${out})`);
      check(spills <= 0, `the window's title within its header (${spills})`);
      await shot(page, `${type.name()}-phone-arabic-${name}${size && '-big'}`);
    }
  }

  // A tab is lower than a finger needs, but feels one beside it too.
  const felt = await tabs.nth(1).evaluate((tab) => {
    const { left, width, top, height } = tab.getBoundingClientRect();
    let hit = 0;

    for (let y = top - 20; y < top + height + 20; y += 1) {
      hit += tab === document.elementFromPoint(left + width / 2, y) ? 1 : 0;
    }

    return hit;
  });

  check(felt >= 43, `a tab feels a finger over ${felt} px`);

  // The arrows turn with the language: the next tab is at the left.
  await tabs.nth(0).click();
  await page.keyboard.press('ArrowLeft');
  check(await tabs.nth(1).getAttribute('aria-selected') === 'true', 'Arabic: the left arrow goes on');
  await browser.close();
};

// A chat with Anna that has something of everything, the times a minute apart, the last one now.
const talk = page => run(page, `
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');
  const wave = Array.from({ length: 40 }, (_, i) => (i * 7) % 32);
  let at = Date.now() - 20 * 60_000;

  const text = (id, words) => {
    at += 60_000;
    store.dispatch(chat.peerTextReceived({ key: 'anna', id, text: words, at }));
  };

  const file = (id, name, mime, more = {}) => {
    const blob = new Blob(['content of ' + name], { type: mime });

    at += 60_000;
    memoryFiles.set(memoryFileKey('anna', id), blob);
    store.dispatch(chat.fileAdded({ key: 'anna', file: {
      id, from: id.startsWith('p.') ? 'peer' : 'me', name, size: blob.size, mime, url: null, transferred: 0,
      status: 0, at, ...more,
    } }));
    store.dispatch(chat.fileCompleted({ key: 'anna', id, url: URL.createObjectURL(blob) }));
  };

  text('p.hello', 'Hello');
  file('p.report', 'report.pdf', 'application/pdf');
  text('p.links', 'Look: www.example.com/a and https://xn--80ak6aa92e.com/login, again www.example.com/a');
  file('p.voice', 'voice.webm', 'audio/webm', { note: { type: 0, duration: 65_000, wave } });
  file('song', 'song.mp3', 'audio/mpeg');
  file('round', 'round.webm', 'video/webm', { note: { type: 1, duration: 4_000 } });
  text('p.trick', 'https://good.example@evil.example/' + 'path/'.repeat(60));
  file('long', 'quarterly-numbers-'.repeat(8) + '.zip', 'application/zip', { caption: 'From https://files.example' });
  text('p.last', 'Bye');
`);

const tabOf = (dialog, name) => dialog.getByRole('tab', { name, exact: true });

const lines = dialog => dialog.getByRole('tabpanel').locator('li');

const lists = async (type) => {
  const name = type.name();

  section(`${name}: the lists`);

  const { browser, page } = await open(type);
  const dialog = pageOf(page);
  const panel = dialog.getByRole('tabpanel');

  await addContact(page, ANNA);
  await addContact(page, { id: 'bob', name: 'Bob' });
  await select(page, 'anna');
  await page.getByRole('main').getByRole('button', { name: 'Anna from work', exact: true }).click();
  await dialog.waitFor();
  check(await tabOf(dialog, 'Media').getAttribute('aria-selected') === 'true', 'it opens on Media');

  // By keyboard alone, while there is nothing yet: once around, back to the first.
  await tabOf(dialog, 'Links').click();

  for (const [tab, empty] of [
    ['Media', 'No photos or videos yet.'],
    ['Files', 'No files yet.'],
    ['Voice', 'No voice messages yet.'],
    ['Links', 'No links yet.'],
  ]) {
    await page.keyboard.press('ArrowRight');
    check(await focusedText(page) === tab, `an arrow goes to ${tab} (${await focusedText(page)})`);
    check(
      await waitFor(empty, 5, () => panel.getByRole('status').getByText(empty, { exact: true }).isVisible()),
      `${tab}: says that it is empty`,
    );
  }

  check(
    await panel.getAttribute('aria-labelledby') === await tabOf(dialog, 'Links').getAttribute('id'),
    'the tab names it',
  );
  await page.keyboard.press('Tab');
  check(await panel.evaluate(element => element === document.activeElement), 'Tab goes on to the empty list');
  check((await facts(dialog)).Description === ANNA.about, 'what they told us is there with any tab');

  // What comes while it is open shows at once.
  await talk(page);
  check(await waitFor('links', 5, async () => await lines(dialog).count() === 3), 'what comes meanwhile is there');

  const links = await panel.getByRole('link').evaluateAll(all => all.map(link => [
    link.getAttribute('href'),
    link.target,
    link.rel,
    link.innerText.split('\n')[0],
  ]));
  const safe = links.every(([, target, rel]) => target === '_blank' && /noopener/.test(rel) && /noreferrer/.test(rel));

  check(safe, 'links open in a tab of their own that knows nothing of us');
  check(
    JSON.stringify(links.map(([href, , , site]) => [href.slice(0, 34), site])) === JSON.stringify([
      ['https://files.example/', 'files.example'],
      ['https://good.example@evil.example/', 'evil.example'],
      ['https://www.example.com/a', 'www.example.com'],
      ['https://xn--80ak6aa92e.com/login', 'xn--80ak6aa92e.com'],
    ]),
    `the newest first, each link once, a caption's too, with the site it really goes to (${JSON.stringify(links)})`,
  );
  await shot(page, `${name}-links`);

  await tabOf(dialog, 'Files').click();
  await waitFor('files', 5, async () => await lines(dialog).count() === 3);

  const files = await lines(dialog).allInnerTexts();

  check(
    /^quarterly/.test(files[0]) && /^song\.mp3/.test(files[1]) && /^report\.pdf/.test(files[2]),
    `Files: the newest first, music too (${JSON.stringify(files)})`,
  );
  check(/You · Today · /.test(files[1]) && /Anna from work · Today · /.test(files[2]), 'whose, and when');
  await shot(page, `${name}-files`);

  const [tab] = await Promise.all([
    page.context().waitForEvent('page', { timeout: 5000 }).catch(() => null),
    page.waitForEvent('download', { timeout: 1500 }).catch(() => null),
    lines(dialog).getByRole('button', { name: 'report.pdf' }).click(),
  ]);

  check(tab !== null, 'a tap opens the file, as in the chat');
  await tab?.close();

  await tabOf(dialog, 'Voice').click();
  await waitFor('voice', 5, async () => await lines(dialog).count() === 2);
  check(
    await lines(dialog).nth(0).getByRole('button', { name: /Play video message/ }).count() === 1
    && await lines(dialog).nth(1).getByRole('button', { name: /Play/ }).count() === 1,
    'Voice: voice and round video messages, to play',
  );

  const round = await lines(dialog).nth(0).getByRole('button', { name: /Play video/ }).boundingBox();

  check(Math.abs(round.width - round.height) < 1, `a round video message is round (${round.width}×${round.height})`);
  await shot(page, `${name}-voice`);

  // To its message, whichever chat is open.
  await page.keyboard.press('Escape');
  await select(page, 'bob');
  await page.getByRole('button', { name: 'Options for Anna from work' }).click();
  await page.getByRole('menuitem', { name: 'Contact info' }).click();
  await tabOf(dialog, 'Voice').click();
  await lines(dialog).nth(1).getByRole('button', { name: 'Show in chat' }).focus();
  await page.keyboard.press('Enter');
  await dialog.waitFor({ state: 'detached' });
  check(
    await waitFor('the message', 5, () => page.evaluate(() => document.activeElement?.closest('[data-id]')
      ?.getAttribute('data-id') === 'p.voice')),
    'Show in chat: her chat opens, the focus on the message',
  );
  check(await run(page, 'return store.getState().ui.selected;') === 'anna', 'the chat is hers');
  await browser.close();
};

// A blue video of about a second, as base64: recorded by Chromium for all of them, as WebKit can't here.
const recordFilm = async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const recorded = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    const brush = canvas.getContext('2d');

    canvas.width = 640;
    canvas.height = 480;

    const recorder = new MediaRecorder(canvas.captureStream(25), { mimeType: 'video/webm' });
    const parts = [];

    const paint = () => {
      brush.fillStyle = '#00f';
      brush.fillRect(0, 0, 640, 480);
    };

    recorder.ondataavailable = ({ data }) => parts.push(data);

    const done = new Promise((resolve) => {
      recorder.onstop = resolve;
    });

    paint();
    recorder.start();

    for (let i = 0; i < 30; i += 1) {
      await new Promise(resolve => setTimeout(resolve, 40));
      paint();
    }

    recorder.stop();
    await done;

    return btoa(String.fromCharCode(...new Uint8Array(await new Blob(parts).arrayBuffer())));
  });

  await browser.close();

  return recorded;
};

// Photos and a video in Anna's chat, the names saying what each is like. Resolves with their names.
const film = async page => run(page, `
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');
  const names = [];
  let at = Date.now() - 20 * 60_000;

  const add = (id, name, blob) => {
    at += 60_000;
    names.push(name);
    memoryFiles.set(memoryFileKey('anna', id), blob);
    store.dispatch(chat.fileAdded({ key: 'anna', file: {
      id, from: id.startsWith('p.') ? 'peer' : 'me', name, size: blob.size, mime: blob.type, url: null, transferred: 0,
      status: 0, at,
    } }));
    store.dispatch(chat.fileCompleted({ key: 'anna', id, url: URL.createObjectURL(blob) }));
  };

  // Two colours beside each other, the second from \`from\` on.
  const canvasOf = (width, height, from, colours) => {
    const canvas = document.createElement('canvas');
    const brush = canvas.getContext('2d');

    canvas.width = width;
    canvas.height = height;
    brush.fillStyle = colours[0];
    brush.fillRect(0, 0, width, height);
    brush.fillStyle = colours[1];
    brush.fillRect(from, 0, width - from, height);

    return canvas;
  };

  const file = (canvas, type) => new Promise(resolve => canvas.toBlob(resolve, type, 0.9));

  // Red at the left, blue at the right, and the camera's mark that it was held on its side: red is up.
  const plain = await file(canvasOf(400, 400, 200, ['#f00', '#00f']), 'image/jpeg');
  const turned = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1,
    0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0];

  add('p.turned', 'turned.jpg', new Blob([plain.slice(0, 2), new Uint8Array(turned), plain.slice(2)],
    { type: 'image/jpeg' }));
  // Its middle, a quarter of it red.
  add('wide', 'wide.png', await file(canvasOf(3000, 1000, 1250, ['#f00', '#00f']), 'image/png'));
  add('p.drawing', 'drawing.svg', new Blob([
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#00f"/></svg>',
  ], { type: 'image/svg+xml' }));
  add('p.broken', 'broken.jpg', new Blob(['not a photo at all'], { type: 'image/jpeg' }));

  add('p.film', 'film.webm', new Blob([Uint8Array.from(atob(a), byte => byte.charCodeAt(0))], { type: 'video/webm' }));

  return names;
`, await recordFilm());

// The colours of a tile's picture: near its top, bottom, left and right edges' middles; null while it has none.
const coloursOf = tile => tile.evaluate((button) => {
  const image = button.querySelector('img');

  if (!image?.complete || !image.naturalWidth) {
    return null;
  }

  const canvas = document.createElement('canvas');
  const brush = canvas.getContext('2d');
  const size = image.naturalWidth;

  canvas.width = size;
  canvas.height = size;
  brush.drawImage(image, 0, 0);

  return [[0.5, 0.1], [0.5, 0.9], [0.1, 0.5], [0.9, 0.5]].map(([x, y]) => {
    const [red, green, blue] = brush.getImageData(Math.floor(size * x), Math.floor(size * y), 1, 1).data;

    return green > 80 ? 'other' : red > 150 && blue < 90 ? 'red' : blue > 150 && red < 90 ? 'blue' : 'other';
  }).join(' ');
});

const COLOURS = {
  'turned.jpg': 'red blue red red',
  'wide.png': 'blue blue red blue',
  'drawing.svg': 'blue blue blue blue',
  'film.webm': 'blue blue blue blue',
};

const media = async (type) => {
  const name = type.name();

  section(`${name}: photos and videos`);

  const { browser, page } = await open(type);
  const dialog = pageOf(page);
  const tiles = dialog.getByRole('tabpanel').getByRole('listitem').getByRole('button');

  await addContact(page, ANNA);
  await select(page, 'anna');

  const names = (await film(page)).reverse();

  const openMedia = async () => {
    await page.getByRole('main').getByRole('button', { name: 'Anna from work', exact: true }).click();
    await tabOf(dialog, 'Media').click();
    await waitFor('the grid', 10, async () => await tiles.count() === names.length);
  };

  const pictured = async (what) => {
    for (const [i, file] of names.entries()) {
      const expected = COLOURS[file];

      if (expected) {
        await waitFor(`${file} pictured`, 15, async () => await coloursOf(tiles.nth(i)) !== null);

        // Turned by its mark, its middle not at an edge: the red at the left and right are the top half's end.
        const colours = await coloursOf(tiles.nth(i));
        const same = file === 'turned.jpg' ? colours?.startsWith('red blue') : colours === expected;

        check(same, `${what}: ${file} is its middle square, turned right (${colours})`);
      }
    }
  };

  await openMedia();
  await pictured('made');

  const label = await tiles.last().getAttribute('aria-label');

  check(/^Photo, Anna from work, Today \d/.test(label), `each says what it is, whose and when (${label})`);

  check(/^Video, /.test(await tiles.first().getAttribute('aria-label')), 'a video says that it is one');

  const broken = tiles.nth(names.indexOf('broken.jpg'));

  check(
    !await broken.locator('img').count() && /18 byte/.test(await broken.innerText()),
    'one that isn\'t a photo: its size',
  );
  await shot(page, `${name}-media`);

  // One Tab stop, arrows inside.
  await tabOf(dialog, 'Media').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  check(/^\w+ 20\d\d$/.test((await focusedText(page)).trim()), `Tab: the month's name (${await focusedText(page)})`);
  await page.keyboard.press('Tab');

  const at = () => tiles.evaluateAll(all => all.indexOf(document.activeElement));

  check(await at() === 0, `then the first (${await at()})`);
  await page.keyboard.press('ArrowRight');
  check(await at() === 1, `an arrow goes to the next (${await at()})`);
  await page.keyboard.press('End');
  check(await at() === names.length - 1, `End to the last (${await at()})`);

  // Its menu.
  await page.keyboard.press('Enter');

  const menu = page.getByRole('menu');

  await menu.waitFor();
  check((await menu.getByRole('menuitem').allTextContents()).join() === 'Open,Show in chat', 'Enter opens its menu');
  await page.keyboard.press('Escape');
  check(!await menu.count() && await dialog.isVisible(), 'Escape closes only the menu');
  check(await at() === names.length - 1, 'the focus back on the photo');

  const [tab] = await Promise.all([
    page.context().waitForEvent('page', { timeout: 5000 }).catch(() => null),
    (async () => {
      await page.keyboard.press('Enter');
      await menu.getByRole('menuitem', { name: 'Open' }).click();
    })(),
  ]);

  check(tab !== null, 'Open: the photo in a tab');
  await tab?.close();

  // Saved: the same after a reload, with no photo read whole again.
  const saved = () => run(page, `
    const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
    const { fileIndex } = await import('/web-rtc-chat/src/core/history/fileIndex.ts');
    const sizes = await Promise.all(['p.turned', 'wide', 'p.broken'].map(async (id) => {
      const content = fileIndex.of('anna', id);

      return content ? (await data.thumb(content.id))?.length ?? 0 : -1;
    }));

    return sizes;
  `);

  const [turned, wide, none] = await saved();

  check(turned > 0 && wide > 0 && turned < 60_000 && wide < 60_000, `small ones are saved (${turned}, ${wide} bytes)`);
  check(none === 0, `none of what isn't a photo (${none})`);
  await saveHistory(page);
  await page.reload();
  await page.getByRole('button', { name: /^Anna from work/ }).first().click();
  await openMedia();
  await pictured('after a reload');

  await tiles.nth(names.indexOf('wide.png')).click();
  await menu.getByRole('menuitem', { name: 'Show in chat' }).click();
  await dialog.waitFor({ state: 'detached' });
  check(
    await waitFor('the message', 5, () => page.evaluate(() => document.activeElement?.closest('[data-id]')
      ?.getAttribute('data-id') === 'wide')),
    'Show in chat: the focus on its message',
  );

  // Gone with the photo.
  await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { fileIndex } = await import('/web-rtc-chat/src/core/history/fileIndex.ts');

    window.wideContent = fileIndex.of('anna', 'wide').id;

    const { deleteMessage } = await import('/web-rtc-chat/src/store/thunks/chat/deleteMessage.ts');

    await store.dispatch(deleteMessage('anna', 'wide'));
  });
  check(
    await waitFor('its small one deleted', 10, () => page.evaluate(async () => {
      const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');

      return await data.thumb(window.wideContent) === null;
    })),
    'a photo deleted takes its small one with it',
  );
  await browser.close();
};

// Scrolls an open list through, down or up, a step at a time as a wheel does. What came by, in that order; the most
// that was drawn at once; how often something on screen moved by itself meanwhile, down, up or to the side.
const walk = (page, down) => page.evaluate(async (by) => {
  const panel = document.querySelector('[role="tabpanel"]');
  const seen = new Set();
  let box = panel;
  let most = 0;
  let moved = 0;
  let still = 0;

  while (!/auto|scroll/.test(getComputedStyle(box).overflowY)) {
    box = box.parentElement;
  }

  while (still < 5) {
    const view = box.getBoundingClientRect();
    const items = [...panel.querySelectorAll('[data-item]')];
    const shown = items.filter((item) => {
      const { top, bottom } = item.getBoundingClientRect();

      return bottom > view.top && top < view.bottom;
    });

    (by > 0 ? shown : [...shown].reverse()).forEach(item => seen.add(item.dataset.item));
    most = Math.max(most, items.length);

    const kept = shown[Math.floor(shown.length / 2)];
    const before = kept?.getBoundingClientRect();
    const from = box.scrollTop;

    box.scrollTop += by;

    const step = box.scrollTop - from;

    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)));

    const now = kept?.isConnected ? kept.getBoundingClientRect() : null;

    if (kept && (!now || Math.abs(before.top - step - now.top) > 1 || Math.abs(before.left - now.left) > 1)) {
      moved += 1;
    }

    // At an end, until nothing is read there any more.
    if (step === 0) {
      still += 1;
      await new Promise(resolve => setTimeout(resolve, 60));
    } else {
      still = 0;
    }
  }

  return { seen: [...seen], most, moved };
}, down ? 300 : -300);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// How far below the tabs the first month's name that shows is, and what it says. Lines aren't whole pixels high, so a
// part of one may be left of the name before it, which nobody sees.
const monthOnTop = page => page.evaluate(() => {
  const tabs = document.querySelector('[role="tablist"]').parentElement.getBoundingClientRect();
  const name = [...document.querySelectorAll('[role="tabpanel"] h3')]
    .find(heading => heading.getBoundingClientRect().bottom > tabs.bottom + 1);

  return { text: name?.innerText.trim(), below: name && Math.round(name.getBoundingClientRect().top - tabs.bottom) };
});

// Opens Anna's page anew on tab `name`, from the saved data.
const reopen = async (page, name) => {
  const dialog = pageOf(page);

  await saveHistory(page);
  await page.reload();
  await page.getByRole('button', { name: /^Anna from work/ }).first().click();
  await page.getByRole('main').getByRole('button', { name: 'Anna from work', exact: true }).click();
  await dialog.waitFor();
  await tabOf(dialog, name).click();
};

const LONG = 900;

// Of a list of any length only this many are drawn at once: at most 173 photos, a page of 50 and the 41 rows of three
// in SHELF_KEPT, the screen and SHELF_AHEAD, some fewer where months end.
const DRAWN = 175;

// Almost four years of a chat, a day and a half between two messages, every third with a link, but for one month:
// only its newest page is loaded.
const long = async (type) => {
  const name = type.name();

  section(`${name}: a long chat`);

  const { browser, page } = await open(type, { viewport: PHONE });
  const dialog = pageOf(page);
  const calendar = page.getByRole('dialog', { name: 'Choose a month' });

  await addContact(page, ANNA);

  // Each link's message and month, the newest first, and the month without any.
  const { links, hole } = await run(page, `
    const day = 24 * 3600_000;
    const from = Date.now() - a * 1.5 * day;
    const monthOf = at => new Date(at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const hole = monthOf(from + 400 * day);
    const links = [];

    for (let n = 0; n < a; n += 1) {
      const at = from + n * 1.5 * day;
      const link = n % 3 === 0 && monthOf(at) !== hole;

      if (link) {
        links.unshift(['p.' + n, monthOf(at)]);
      }

      // Written then, not now.
      store.dispatch({ type: chat.peerTextReceived.type, payload: { key: 'anna', message: {
        kind: 0, id: 'p.' + n, from: 'peer', text: link ? 'https://site-' + n + '.example/' : 'words ' + n, at,
      } } });
    }

    return { links, hole };
  `, LONG);
  const ids = links.map(([id]) => id);

  await reopen(page, 'Media');

  // Storage that doesn't answer once.
  await run(page, `
    const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
    const { shelfBefore } = data;

    data.shelfBefore = () => {
      data.shelfBefore = shelfBefore;

      return Promise.reject(new Error('made up by the test'));
    };
  `);
  await tabOf(dialog, 'Links').click();
  check(
    await waitFor('the failure', 10, () => dialog.getByRole('alert').isVisible()),
    'a list that can\'t be read says so, the page stays',
  );
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await waitFor('the first page', 10, async () => await lines(dialog).count() > 0);

  const first = await lines(dialog).count();

  check(first < ids.length / 2, `not all at once (${first} of ${ids.length})`);

  // All the way down and up again.
  const down = await walk(page, true);

  check(same(down.seen, ids), `scrolled down, all come, none twice, the newest first (${down.seen.length})`);
  check(down.most < DRAWN, `never more than ${DRAWN} are drawn (${down.most})`);
  check(down.moved === 0, `nothing moves by itself (${down.moved})`);

  // From the header down to the first line under them.
  const covered = await tabOf(dialog, 'Links').evaluate((tab) => {
    const bar = tab.closest('[role="tablist"]').parentElement;
    const header = tab.closest('dialog').querySelector('header, h2').closest('div, header').getBoundingClientRect();
    const { left, top } = tab.getBoundingClientRect();
    const over = [];

    for (let y = header.bottom + 2; y < top + 10; y += 2) {
      over.push(bar.contains(document.elementFromPoint(left + 5, y)));
    }

    return over;
  });

  check(covered.length > 0 && covered.every(Boolean), `the tabs stay at the top, nothing shows above (${covered})`);

  const under = await monthOnTop(page);

  check(Math.abs(under.below) <= 1, `a month's name stays right under them (${JSON.stringify(under)})`);
  await shot(page, `${name}-long`);

  const up = await walk(page, false);

  check(same(up.seen, [...ids].reverse()), `up again, all come back (${up.seen.length})`);
  check(up.most < DRAWN && up.moved === 0, `as few drawn, nothing moves (${up.most}, ${up.moved})`);

  const months = [...new Set(links.map(([, month]) => month))];
  const named = (await dialog.getByRole('tabpanel').getByRole('heading').allInnerTexts()).map(text => text.trim());

  check(same(named, months.slice(0, named.length)), `a name for each month (${named.slice(0, 3)})`);

  // To a month years ago, by keyboard alone.
  const [, year] = hole.split(' ');
  const goal = `${hole.startsWith('March') ? 'April' : 'March'} ${year}`;

  await dialog.getByRole('heading').getByRole('button').first().focus();
  await page.keyboard.press('Enter');
  await calendar.waitFor();

  const years = calendar.getByRole('group').getByRole('button');

  await waitFor('the years', 5, async () => await years.count() > 0 && await years.first().isEnabled());
  check(/^20\d\d$/.test(await years.first().innerText()), 'it starts at the years');
  await shot(page, `${name}-years`);
  await years.filter({ hasText: year }).focus();
  await page.keyboard.press('Enter');
  await waitFor('the months', 5, () => calendar.getByRole('button', { name: goal, exact: true }).isEnabled());
  check(
    await calendar.getByRole('button', { name: hole, exact: true }).isDisabled(),
    `a month with messages but no links can't be chosen (${hole})`,
  );
  await shot(page, `${name}-months`);
  await calendar.getByRole('button', { name: goal, exact: true }).focus();
  await page.keyboard.press('Enter');
  await calendar.waitFor({ state: 'detached' });
  check((await focusedText(page)).trim() === goal, `the focus is on its name (${await focusedText(page)})`);

  // More is read above it meanwhile.
  await waitFor('the page above', 5, async () => (
    await dialog.getByRole('tabpanel').getByRole('heading').first().innerText()).trim() !== goal);

  const there = await monthOnTop(page);
  const newest = links.find(([, month]) => month === goal)[0];

  check(there.text === goal && Math.abs(there.below) <= 1, `it is right under the tabs (${JSON.stringify(there)})`);
  check(await lines(dialog).count() < DRAWN, `what is between isn't drawn (${await lines(dialog).count()})`);
  check(
    await dialog.locator('section', { hasText: goal }).locator('[data-item]').first()
      .getAttribute('data-item') === newest,
    'its newest first',
  );
  await shot(page, `${name}-gone`);

  // One comes meanwhile, years later than what is read.
  await run(page, `store.dispatch(chat.peerTextReceived({
    key: 'anna', id: 'p.new', text: 'https://new.example/',
  }));`);
  await page.waitForTimeout(200);

  const after = await monthOnTop(page);

  check(
    same(after, there) && !await dialog.locator('[data-item="p.new"]').count(),
    `one that comes meanwhile moves nothing (${JSON.stringify(after)})`,
  );

  // On from there, both ways, and an old message shown in the chat.
  const on = await walk(page, true);
  const back = await walk(page, false);

  // The end of the month above is still under the tabs.
  const fromThere = on.seen.slice(on.seen.indexOf(newest));

  check(same(fromThere, ids.slice(ids.indexOf(newest))), `on down from there, none missing (${fromThere.length})`);
  check(same(back.seen, [...ids].reverse().concat('p.new')), `and up to the new one (${back.seen.length})`);
  check(on.moved + back.moved === 0, `nothing moves (${on.moved}, ${back.moved})`);
  await walk(page, true);
  await dialog.locator('[data-item="p.12"]').getByRole('button', { name: 'Show in chat' }).click();
  await dialog.waitFor({ state: 'detached' });

  const shown = page.locator('[data-id="p.12"]');

  check(
    await waitFor('the old message', 10, () => shown.evaluate(message => message === document.activeElement
      && message.getBoundingClientRect().top > 0 && message.getBoundingClientRect().bottom < window.innerHeight)
      .catch(() => false)),
    'Show in chat: an old message is in view, with the focus',
  );
  check(await page.locator('[data-id="p.13"]').count() === 1, 'and what was written around it');
  await shot(page, `${name}-shown`);
  await browser.close();
};

const PHOTOS = 600;

// Photos over two years, a third of them in one month: the grid.
const years = async (type) => {
  const name = type.name();

  section(`${name}: years of photos`);

  const { browser, page } = await open(type, { viewport: PHONE });
  const dialog = pageOf(page);
  const tiles = dialog.getByRole('tabpanel').getByRole('listitem').getByRole('button');

  await addContact(page, ANNA);

  const ids = await run(page, `
    const day = 24 * 3600_000;
    const from = Date.now() - 700 * day;
    const start = new Date(from + 300 * day);
    const holiday = new Date(start.getFullYear(), start.getMonth(), 2).getTime();
    const times = Array.from({ length: a }, (_, n) => (n % 3 ? from + n * 700 * day / a : holiday + n * 25 * day / a));

    return times.sort((one, two) => one - two).map((at, n) => {
      const id = 'p.' + n;

      store.dispatch(chat.fileAdded({ key: 'anna', file: {
        id, from: 'peer', name: n + '.jpg', size: 1200, mime: 'image/jpeg', url: null, transferred: 1200, status: 1, at,
      } }));

      return id;
    }).reverse();
  `, PHOTOS);

  await reopen(page, 'Media');
  await waitFor('the first page', 10, async () => await tiles.count() > 0);

  const down = await walk(page, true);
  const up = await walk(page, false);

  // Within a row they come from the left.
  const order = seen => [...seen].sort((one, two) => two.slice(2) - one.slice(2));

  check(same(order(down.seen), ids), `scrolled down, all come (${down.seen.length} of ${ids.length})`);
  check(same(order(up.seen), ids), `up again, all come back (${up.seen.length})`);
  check(down.most < DRAWN && up.most < DRAWN, `never more than ${DRAWN} are drawn (${down.most}, ${up.most})`);
  check(down.moved + up.moved === 0, `none changes its place, nor its column (${down.moved}, ${up.moved})`);

  // The first photo in view (it can be under the tabs), and how far below the top of the window's content it is.
  const inView = () => page.evaluate(() => {
    const { top: from } = document.querySelector('[role="tabpanel"]').parentElement.getBoundingClientRect();
    const item = [...document.querySelectorAll('[data-item]')].find(one => one.getBoundingClientRect().bottom > from);

    return [item.dataset.item, Math.round(item.getBoundingClientRect().top - from)];
  });

  const wheel = async (steps) => {
    for (let i = 0; i < steps; i += 1) {
      await tiles.first().evaluate((tile) => {
        tile.closest('[role="tabpanel"]').parentElement.scrollTop += 300;
      });
      await page.waitForTimeout(50);
    }
  };

  // Text twice as big, and back: much longer, then much shorter than it was scrolled.
  await wheel(8);
  await page.waitForTimeout(300);

  const [held, top] = await inView();
  const text = await page.addStyleTag({ content: 'html { font-size: 200%; }' });

  await page.waitForTimeout(300);

  const [heldBig] = await inView();

  await text.evaluate(style => style.remove());
  await page.waitForTimeout(300);

  const [again, topAgain] = await inView();

  check(heldBig === held, `text twice as big: what was in view still is (${held}, ${heldBig})`);
  check(again === held && Math.abs(topAgain - top) <= 3, `and back (${held} at ${top}, ${again} at ${topAgain})`);
  await walk(page, false);

  // By keyboard: the month's name, then one of its photos; arrows go on into the next month.
  const names = dialog.getByRole('tabpanel').getByRole('heading').getByRole('button');

  const stops = () => Promise.all([names, tiles].map(all => all.evaluateAll(
    buttons => buttons.flatMap((button, i) => (button.tabIndex === 0 ? [i] : [])),
  )));

  await tiles.first().focus();

  const few = await stops();

  check(same(few, [[0], [0]]), `one month's name and one photo are Tab stops (${JSON.stringify(few)})`);
  await names.first().focus();
  await page.keyboard.press('Tab');

  for (let i = 0; i < 30 && same((await stops())[0], [0]); i += 1) {
    await page.keyboard.press('ArrowDown');
  }

  const [[month], [photo]] = await stops();

  check(month === 1 && photo > 0, `arrows go on into the month before, its name the stop then (${month}, ${photo})`);
  check(
    await tiles.nth(photo).evaluate(tile => tile === document.activeElement
      && tile.contains(document.elementFromPoint(
        tile.getBoundingClientRect().left + 5,
        tile.getBoundingClientRect().top + 5,
      ))),
    'the photo with the focus isn\'t under the names',
  );
  await page.keyboard.press('Shift+Tab');
  check(await names.nth(1).evaluate(button => button === document.activeElement), 'Shift and Tab: its month\'s name');
  await shot(page, `${name}-years-grid`);
  await browser.close();
};

await runParts(Object.fromEntries([chromium, firefox, webkit].flatMap(type => [
  [`shows ${type.name()}`, () => contents(type)],
  [`does ${type.name()}`, () => actions(type)],
  [`phone ${type.name()}`, () => phone(type)],
  [`lists ${type.name()}`, () => lists(type)],
  [`media ${type.name()}`, () => media(type)],
  [`long ${type.name()}`, () => long(type)],
  [`years ${type.name()}`, () => years(type)],
])));
