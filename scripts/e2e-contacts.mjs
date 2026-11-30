// The contact list window (the sidebar's Contacts button): everyone, archived and blocked ones too, by name from A to
// Z in the app's language; the search over our name for them, the name they gave themselves (without case or
// accents) and their phone number; nothing found; a tap opens the chat and closes the window; no contacts yet; a
// phone-sized window with nothing wider than the screen. In Chromium, Firefox and WebKit. It reaches into the app's
// modules, which only the dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-contacts.mjs [screenshot folder]
import { mkdirSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2];
const WIDE = { width: 1000, height: 700 };
const PHONE = { width: 390, height: 760 };

const { finish, note, section } = report;

const check = (what, ok) => report.check(ok, what);

const shot = async (page, name) => {
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const addContact = (page, contact) => page.evaluate(async (contact) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set(contact.id, key);
  store.dispatch(contactAdded({
    favourite: false,
    blocked: false,
    archived: false,
    verified: false,
    safety: 'test',
    identity: 'x',
    myKey: key.publicKey,
    secrets: [contact.id.padEnd(43, 's')],
    sendSecret: contact.id.padEnd(43, 's'),
    lastConnected: null,
    ...contact,
  }));
}, contact);

const selected = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return store.getState().ui.selected;
});

const shownNames = dialog => dialog.locator('li button').evaluateAll(
  buttons => buttons.map(button => button.querySelector('span:nth-child(2) span').textContent),
);

const run = async (type) => {
  section(type.name());

  const browser = await type.launch();
  const context = await browser.newContext({ viewport: WIDE, locale: 'en-GB', deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[page error] ${err.message}`));
  await page.goto(URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();

  const button = page.getByRole('button', { name: 'Contacts', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Contacts' });
  const search = dialog.getByLabel('Search');

  await button.click();
  check('no contacts yet: said', await dialog.getByText('No contacts yet.').isVisible());
  check('no contacts yet: no search', !(await search.count()));
  await page.keyboard.press('Escape');
  check('Escape closes it', !(await dialog.count()));

  await addContact(page, { id: 'zoe', name: 'Zoë' });
  await addContact(page, { id: 'emile', name: '', firstName: 'Émile', lastName: 'Zola', mood: '🎨' });
  await addContact(page, { id: 'anna', name: 'anna' });
  await addContact(page, { id: 'bob', name: 'Bob', archived: true });
  await addContact(page, { id: 'carl', name: 'Carl', blocked: true, phone: '+994501234567' });

  await button.click();
  check('search has the focus', await search.evaluate(input => input === document.activeElement));

  const all = await shownNames(dialog);

  check(`everyone, A to Z: ${all.join(', ')}`, all.join() === 'anna,Bob,Carl,Émile Zola,Zoë');
  check('the mood after the name', await dialog.getByText('🎨').isVisible());
  check('archived marked', await dialog.getByRole('button', { name: 'Bob' }).getByTitle('Archived').count() === 1);
  check('blocked marked', await dialog.getByRole('button', { name: 'Carl, blocked' }).count() === 1);
  await shot(page, `${type.name()}-list`);

  const finds = async (query, expected) => {
    await search.fill(query);

    const names = await shownNames(dialog);

    const what = `"${query}" finds ${expected.join(', ') || 'no one'} (${names.join(', ')})`;

    check(what, names.join() === expected.join());
  };

  await finds('ANN', ['anna']);
  await finds('emile', ['Émile Zola']);
  await finds('zo', ['Émile Zola', 'Zoë']);
  await finds('zoe', ['Zoë']);
  await finds('émile z', ['Émile Zola']);
  await finds('  bob ', ['Bob']);
  await finds('+994', ['Carl']);
  await finds('50 123-45', ['Carl']);
  await finds('99450', ['Carl']);
  await finds('xyz', []);
  check('nothing found: said', await dialog.getByText('No one found.').isVisible());
  await shot(page, `${type.name()}-none`);

  await finds('bo', ['Bob']);
  await dialog.getByRole('button', { name: 'Bob' }).click();
  check('a tap closes the window', !(await dialog.count()));
  check('a tap opens their chat', await selected(page) === 'bob');

  await button.click();
  check('the search starts empty again', await search.inputValue() === '');
  await page.setViewportSize(PHONE);
  await shot(page, `${type.name()}-phone`);
  check('phone: nothing wider than the screen', await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  ));
  check('phone: the window fits', await dialog.evaluate(box => box.getBoundingClientRect().right <= window.innerWidth));

  await browser.close();
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

for (const type of [chromium, firefox, webkit]) {
  await run(type);
}

finish();
