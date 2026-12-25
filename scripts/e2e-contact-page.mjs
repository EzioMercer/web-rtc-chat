// A contact's own page, in Chromium, Firefox and WebKit: opened from the chat's header (by keyboard too, the focus
// back on it after) and from a contact's menu, whichever chat is open; the picture, name, mood, when we were last
// connected, their own name where we call them something else, the description, the phone number spaced and to call,
// the birthday; nothing of what they didn't give; what can be done with them, the page staying open and the button
// keeping the focus, a renamed one shown at once, a deleted one closing it. On a phone: everything within the screen,
// also a long name, text twice as big and Arabic (mirrored, the number not).
//   npm run e2e -- contact-page [--shots=folder]
import { chromium, firefox, webkit } from 'playwright';
import { addContact } from './lib/addContact.mjs';
import { newUser } from './lib/newUser.mjs';
import { run } from './lib/run.mjs';
import { runParts } from './lib/runParts.mjs';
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

  const press = async (name) => {
    await dialog.getByRole('button', { name, exact: true }).focus();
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
    check(await focusedText(page) === off, `the same button undoes it (${await focusedText(page)})`);
  }

  await press('Unarchive');
  await press('Rename');

  const rename = page.getByRole('dialog', { name: 'Rename contact' });

  await rename.getByLabel('Name').fill('Anna V.');
  await page.keyboard.press('Enter');
  await rename.waitFor({ state: 'detached' });
  check(await dialog.getByRole('heading', { name: 'Anna V.' }).count() === 1, 'a new name shows at once');
  check(await focusedText(page) === 'Rename', 'and the focus is back on Rename');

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

      return Math.round(list.getBoundingClientRect().right - words.getBoundingClientRect().right);
    });
  });

  check(ends.length === 4 && ends.every(end => end < 2), `Arabic: each under its label, at the right (${ends})`);
  check(await number.evaluate(link => getComputedStyle(link).direction) === 'ltr', 'the number left to right');
  check(!(await tooWide(page, title)).length, 'Arabic: within the screen');
  await shot(page, `${type.name()}-phone-arabic`);
  await browser.close();
};

await runParts(Object.fromEntries([chromium, firefox, webkit].flatMap(type => [
  [`shows ${type.name()}`, () => contents(type)],
  [`does ${type.name()}`, () => actions(type)],
  [`phone ${type.name()}`, () => phone(type)],
])));
