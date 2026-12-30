// Everything by keyboard and for screen readers, in Chromium, Firefox and WebKit:
// - keyboard: the messages (one Tab stop, arrows, their menu, their own links and buttons), the menus (arrows, letters,
//   Escape, the focus given back), the emoji grid and the calendar;
// - spoken: what is said by itself (messages, the app's notes, calls), what the list and the fields say, errors with
//   their fields;
// - screens: every screen checked by axe (WCAG 2.2 A and AA, best practices) and its colours in all four themes, at
//   AAA in the two with higher contrast.
//   npm run e2e -- a11y [--shots=folder]
import axe from 'axe-core';
import { chromium, devices, firefox, webkit } from 'playwright';
import { pause } from './lib/pause.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { shot } from './lib/shot.mjs';
import { run } from './lib/run.mjs';
import { newUser } from './lib/newUser.mjs';
import { openApp } from './lib/openApp.mjs';
import { fakeSpeech } from './lib/fakeSpeech.mjs';
import { makeFilm } from './lib/makeFilm.mjs';
import { makeWav } from './lib/makeWav.mjs';
import { putFiles } from './lib/putFiles.mjs';
import { sendNotes } from './lib/sendNotes.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const { check, section } = report;

// `device`: a viewport, or one of Playwright's phones.
const open = (type, device = { width: 1100, height: 820 }) => newUser(type, type.name(), { device });

// Contacts who are never there, each with a message, and a chat with one of every kind of message.
const seed = async (page) => {
  await run(page, `
    const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
    const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
    const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');

    for (const [id, name, more] of [['anna', 'Anna', { favourite: true, verified: true }], ['bob', 'Bob', {}]]) {
      const key = await newContactKey();

      contactKeys.set(id, key);
      store.dispatch(contactAdded({
        id, name, favourite: false, blocked: false, archived: false, verified: false, safety: 'test', identity: 'x',
        myKey: key.publicKey, secrets: [id.padEnd(43, 's')], sendSecret: id.padEnd(43, 's'), lastConnected: null,
        ...more,
      }));
    }

    const key = 'anna';
    const at = Date.now();
    const file = more => store.dispatch(chat.fileAdded({ key, file: {
      size: 120000, mime: 'application/pdf', url: null, transferred: 120000, status: 1, at, ...more,
    } }));

    store.dispatch(chat.peerTextReceived({ key: 'bob', id: 'p.bob', text: 'Hello from Bob' }));
    store.dispatch(chat.messageQueued({ key, id: 'one', text: 'Meet tomorrow at 5' }));
    store.dispatch(chat.changesDelivered({ key, signals: [{ t: 0, id: 'one' }] }));
    store.dispatch(chat.peerTextReceived({ key, id: 'p.two', text: 'I will bring the map' }));
    store.dispatch(chat.messageQueued({ key, id: 'reply', text: 'My reply', replyTo: 'p.two' }));
    file({ id: 'p.file', from: 'peer', name: 'plan.pdf', caption: 'The plan' });
    file({ id: 'p.voice', from: 'peer', name: 'v.webm', mime: 'audio/webm', note: { type: 0, duration: 5000,
      wave: [1, 9, 20, 9] } });
    file({ id: 'p.round', from: 'peer', name: 'r.webm', mime: 'video/webm', note: { type: 1, duration: 5000 } });
    store.dispatch(chat.peerLocationReceived({
      key,
      message: { kind: 2, id: 'p.place', from: 'peer', lat: 40.4, lng: 49.8, at },
    }));
    store.dispatch(chat.peerTextReceived({ key, id: 'p.last', text: 'The last one' }));
    store.dispatch(chat.peerReacted({ key, id: 'one', emoji: '😂' }));
    store.dispatch(ui.conversationSelected(key));
  `);
  await page.locator('[data-id="p.last"]').waitFor();
};

// What the keyboard is on: the message, or the name of the button, link or field.
const focused = page => page.evaluate(() => {
  const at = document.activeElement;

  return at?.dataset.id
    ?? at?.getAttribute('aria-label')
    ?? (at?.matches('textarea, input') ? at.placeholder : at?.textContent?.trim())
    ?? '';
});

const isFocused = async (page, wanted, what) => {
  const now = await waitFor(what, 2, async () => (await focused(page)) === wanted) ? wanted : await focused(page);

  check(now === wanted, `${what} (${JSON.stringify(now)})`);
};

const press = async (page, ...keys) => {
  for (const key of keys) {
    await page.keyboard.press(key);
    await pause(60);
  }
};

// Safari's Tab stops at text fields only, unless told otherwise; its own key for all of them is Option+Tab.
const tabKey = type => (type === webkit ? 'Alt+Tab' : 'Tab');

const menus = page => page.getByRole('menu').count();

const messagesByKeyboard = async (page, tab) => {
  await page.locator('form textarea').focus();
  await press(page, `Shift+${tab}`, `Shift+${tab}`);

  // Back from the field: the paper clip, then the newest message's own buttons.
  for (let i = 0; i < 6 && (await focused(page)) !== 'p.last'; i += 1) {
    await press(page, `Shift+${tab}`);
  }

  await isFocused(page, 'p.last', 'Tab comes to the newest message');
  await press(page, 'ArrowUp');
  await isFocused(page, 'p.place', 'up: the message before');
  await press(page, 'Home');
  await isFocused(page, 'one', 'Home: the first');
  await press(page, 'ArrowUp');
  await isFocused(page, 'one', 'up from the first stays');
  await press(page, 'ArrowDown');
  await isFocused(page, 'p.two', 'down: the next');
  await press(page, 'ArrowDown');
  await isFocused(page, 'reply', 'and the next');
  await press(page, tab);
  check((await focused(page)).startsWith('Anna'), `Tab goes to its quote (${await focused(page)})`);
  await press(page, tab);
  await isFocused(page, 'Reply', 'then Reply');
  await press(page, tab);
  await isFocused(page, 'Message options', 'then its options');
  await shot(page, 'message');
  await press(page, tab);

  const after = await page.evaluate(() => document.activeElement?.closest('[data-id]')?.dataset.id ?? null);

  check(after === null, `then out of the messages (${after})`);

  await press(page, `Shift+${tab}`);
  await isFocused(page, 'Message options', 'and back into the same message');
  await press(page, 'ArrowUp');
  await isFocused(page, 'p.two', 'up from one of its buttons');
  await press(page, 'ArrowUp');
};

const menuByKeyboard = async (page) => {
  await press(page, 'Enter');
  await isFocused(page, 'Reply', 'Enter opens the menu, on its first action');
  check(await page.getByRole('menu', { name: 'Message options' }).count() === 1, 'the menu has a name');
  await shot(page, 'menu');
  await press(page, 'ArrowDown');
  await isFocused(page, 'Edit', 'down');
  await press(page, 'End');
  await isFocused(page, 'Delete', 'End');
  await press(page, 'ArrowDown');
  await isFocused(page, '👍', 'down from the last: round to the first');
  await press(page, 'ArrowRight');
  check(await focused(page) !== '👍', 'right: the next reaction');
  await press(page, 's');
  await isFocused(page, 'Select', 'a letter: the first that starts with it');
  await press(page, 'Escape');
  await isFocused(page, 'one', 'Escape gives the focus back');
  check(await menus(page) === 0, 'and closes the menu');

  await press(page, 'Shift+F10');
  await isFocused(page, 'Reply', 'Shift+F10 opens it too');
  await press(page, 'Enter');
  await waitFor('the reply bar', 3, () => page.getByRole('button', { name: 'Cancel reply' }).isVisible());
  await isFocused(page, 'Offline: sent when they\'re online', 'Reply goes to the message field');
  await press(page, 'Escape');
};

const deleteByKeyboard = async (page) => {
  await page.locator('[data-id="reply"]').focus();
  await press(page, 'Enter', 'End', 'Enter');

  const waiting = await page.getByRole('dialog').isVisible().catch(() => false);

  if (waiting) {
    await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).press('Enter');
  }

  await waitFor('the message gone', 3, async () => await page.locator('[data-id="reply"]').count() === 0);
  await isFocused(page, 'p.file', 'a message deleted: the focus on the one after it');
};

const otherMenus = async (page) => {
  await page.getByRole('button', { name: 'Options for Bob' }).focus();
  await press(page, 'Enter');
  await isFocused(page, 'Select', 'a chat\'s menu opens on its first action');
  check(
    await page.getByRole('button', { name: 'Options for Bob' }).getAttribute('aria-expanded') === 'true',
    'its button says that it is open',
  );
  await press(page, 'Escape');
  await isFocused(page, 'Options for Bob', 'Escape: back on its button');

  await page.getByRole('button', { name: 'Attach' }).focus();
  await press(page, 'Enter');
  await isFocused(page, 'File(s)', 'the paper clip\'s menu');
  await press(page, 'ArrowDown');
  await isFocused(page, 'Location', 'down');
  await press(page, 'Escape');
  await isFocused(page, 'Attach', 'back on the paper clip');

  // Chats selected: Escape closes the menu first, then ends the selection.
  await run(page, 'store.dispatch(ui.chatPickToggled(\'bob\'));');
  await page.getByRole('button', { name: 'More actions' }).focus();
  await press(page, 'Enter');
  check(await menus(page) === 1, 'the menu of the chats selected');
  await press(page, 'Escape');
  check(
    await menus(page) === 0 && await page.getByRole('button', { name: 'More actions' }).isVisible(),
    'Escape closes only the menu',
  );
  await press(page, 'Escape');
  await waitFor('the selection ended', 2, async () => !await page.getByRole('button', { name: 'More actions' })
    .isVisible());
};

const emojiByKeyboard = async (page, tab) => {
  await page.locator('[data-id="p.last"]').focus();
  await press(page, 'Enter', 'Home', 'ArrowLeft', 'End', 'ArrowDown');
  await page.getByRole('menuitem', { name: 'More reactions' }).focus();
  await press(page, 'Enter');
  await page.getByRole('button', { name: 'grinning face', exact: true }).waitFor();

  const search = page.getByRole('searchbox').or(page.getByPlaceholder('Search emoji')).first();

  await search.focus();

  let presses = 0;

  // From the search: the groups, then the grid, then out.
  const inside = () => page.evaluate(() => document.activeElement?.closest('[role="group"]')?.getAttribute('aria-label')
    ?? (document.activeElement?.closest('section') ? 'grid' : 'out'));

  const seen = [];

  for (; presses < 6; presses += 1) {
    await press(page, tab);

    const where = await inside();

    if (where !== seen.at(-1)) {
      seen.push(where);
    }
  }

  check(seen.includes('Emoji groups') && seen.includes('grid'), `the groups and the grid, a Tab each (${seen})`);

  await page.locator('dialog section button[tabindex="0"]').first().focus();

  const first = await focused(page);

  await press(page, 'ArrowRight');

  const second = await focused(page);

  await press(page, 'ArrowDown');

  const third = await focused(page);

  check(new Set([first, second, third]).size === 3, `arrows move in the grid (${[first, second, third]})`);
  await press(page, 'Enter');
  await waitFor('the reaction', 3, () => run(page, `return Boolean(store.getState().chat.anna?.messages
    .find(m => m.id === 'p.last').reactions?.mine);`));
  await isFocused(page, 'p.last', 'an emoji chosen: back on the message');
};

const calendarByKeyboard = async (page) => {
  await page.getByRole('button', { name: 'Today', exact: true }).focus();
  await press(page, 'Enter');

  const dialog = page.getByRole('dialog');
  const days = dialog.getByRole('group').getByRole('button');

  await waitFor('the days', 5, async () => await days.count() > 0 && await days.evaluateAll(
    all => all.some(day => day.tabIndex === 0 && !day.disabled),
  ));

  const stops = await days.evaluateAll(all => all.filter(day => day.tabIndex === 0).length);

  check(stops === 1, `the days are one Tab stop (${stops})`);
  await dialog.getByRole('group').locator('button[tabindex="0"]').focus();
  await press(page, 'Enter');
  await waitFor('the window closed', 5, async () => await dialog.count() === 0);
};

const keyboard = async (type) => {
  section(`Keyboard: ${type.name()}`);

  const { browser, page } = await open(type);
  const tab = tabKey(type);

  await seed(page);
  await messagesByKeyboard(page, tab);
  await menuByKeyboard(page);
  await deleteByKeyboard(page);
  await otherMenus(page);
  await emojiByKeyboard(page, tab);
  await calendarByKeyboard(page);
  await browser.close();
};

// On a phone the messages can't be focused (a tap would take the focus from the text field and close its keyboard),
// but their buttons are there for a screen reader.
const phone = async (type, name) => {
  section(`Phone: ${name}`);

  const { browser, page } = await open(type, devices[name]);

  await seed(page);

  const message = page.locator('[data-id="p.last"]');

  check(await message.getAttribute('tabindex') === null, 'the messages take no focus');
  check(
    await message.getByRole('button', { name: 'Message options' }).count() === 1,
    'a screen reader finds their options',
  );
  await message.getByRole('button', { name: 'Message options' }).dispatchEvent('click');
  await isFocused(page, 'Reply', 'which open the menu');
  await browser.close();
};

// Keeps what live places on the page say, with how: "polite: Anna: Hello".
const listen = page => page.evaluate(() => {
  window.said = [];

  new MutationObserver((changes) => {
    changes.forEach(({ target }) => {
      const place = (target.nodeType === 1 ? target : target.parentElement)?.closest('[aria-live], [role="alert"]');
      const text = place?.textContent.trim();

      if (text) {
        window.said.push(`${place.getAttribute('aria-live') ?? 'alert'}: ${text}`);
      }
    });
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
});

const says = async (page, wanted, what) => {
  const heard = () => page.evaluate(() => window.said);

  await waitFor(what, 4, async () => (await heard()).includes(wanted));
  check((await heard()).includes(wanted), `${what} (${JSON.stringify((await heard()).slice(-4))})`);
  await page.evaluate(() => {
    window.said = [];
  });
};

const call = (page, source) => run(page, `
  const call = await import('/web-rtc-chat/src/store/call/callSlice.ts');
  ${source}
`);

const spoken = async (type) => {
  section(`Spoken: ${type.name()}`);

  const { browser, page } = await open(type);

  await seed(page);
  await pause(800);
  await listen(page);

  // Messages, by the open chat (Anna's) or another one.
  await run(page, `store.dispatch(chat.peerTextReceived({ key: 'anna', id: 'p.new', text: 'See you there' }));`);
  await says(page, 'polite: Anna: See you there', 'a message in the open chat: who and what');
  await run(page, `store.dispatch(chat.peerTextReceived({ key: 'bob', id: 'p.b1', text: 'Secret' }));`);
  await says(page, 'polite: New message from Bob', 'one in another chat: only from whom');
  await run(page, `for (const n of [2, 3]) {
    store.dispatch(chat.peerTextReceived({ key: 'bob', id: 'p.b' + n, text: 'Secret' }));
  }`);
  await says(page, 'polite: 2 new messages from Bob', 'two at once: how many');
  await run(page, `
    const { snoozedSet } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');

    store.dispatch(snoozedSet({ id: 'bob', until: 8.64e15 }));
    store.dispatch(chat.peerTextReceived({ key: 'bob', id: 'p.b4', text: 'Quiet' }));
    window.said = [];
  `);
  await run(page, `store.dispatch(chat.messageQueued({ key: 'anna', id: 'ours', text: 'Ours' }));`);
  await run(page, `store.dispatch(chat.addNotice({ key: 'anna', notice: { key: 'notice.callEnded' } }));`);
  await says(page, 'polite: Call ended.', 'the app\'s note');
  await pause(600);
  check(!await page.evaluate(() => window.said.some(text => text.includes('Ours'))), 'ours isn\'t said');
  check(!await page.evaluate(() => window.said.some(text => text.includes('Bob'))), 'nor one in a snoozed chat');

  await call(page, 'store.dispatch(call.callStarted({ key: \'bob\', status: 2, video: false, echoGuard: false }));');
  await says(page, 'assertive: Incoming call from Bob', 'an incoming call, at once');
  await call(page, 'store.dispatch(call.callActive());');
  await says(page, 'polite: In a call with Bob', 'a call answered');
  await call(page, 'store.dispatch(call.callEnded());');

  // The chat list.
  const anna = page.locator('nav').getByRole('button', { name: 'Anna', exact: true });

  check(await anna.getAttribute('aria-current') === 'true', 'the open chat is marked in the list');

  const marks = await anna.evaluate(button => (
    document.getElementById(button.getAttribute('aria-describedby'))?.textContent));

  check(marks === 'Favourite, Verified', `what its icons say (${marks})`);
  check(
    await page.getByRole('article', { name: /^You Meet tomorrow at 5 .*😂.*Delivered$/ }).count() === 1,
    'a message: who, what, reactions, delivered',
  );
  check(
    await page.getByRole('link', { name: /^Location, Open in a maps app/ }).count() === 1,
    'a location says what it is',
  );

  // A field and its error.
  await page.getByRole('button', { name: 'Add contact' }).click();
  await page.getByRole('tab', { name: 'I have an invite' }).click();
  check(
    await page.getByRole('tabpanel', { name: 'I have an invite' }).count() === 1,
    'the tab\'s panel is named by it',
  );

  const link = page.getByRole('dialog').getByRole('textbox');

  await link.fill('not a link');
  await page.keyboard.press('Enter');
  await waitFor('the error', 3, async () => await link.getAttribute('aria-invalid') === 'true');

  const why = await link.evaluate(input => input.getAttribute('aria-describedby').split(' ')
    .map(id => document.getElementById(id)).find(element => element?.getAttribute('role') === 'alert')?.textContent);

  check(Boolean(why), `a wrong link: its field says why (${why})`);
  await page.keyboard.press('Escape');

  // Nothing found, said by a place that was there before.
  await page.getByRole('button', { name: 'Contacts', exact: true }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('zzzz');
  check(
    await waitFor('nothing found', 3, () => page.getByRole('dialog').getByRole('status').getByText(/\w/).isVisible()),
    'a search that finds nothing says so',
  );
  await page.keyboard.press('Escape');

  // What the search in all chats finds, and the message the one in a chat shows.
  await page.getByRole('searchbox', { name: 'Search all chats' }).fill('secret');
  await says(page, 'polite: Messages found: 3', 'how many messages were found');
  await page.getByRole('searchbox', { name: 'Search all chats' }).press('Escape');
  await page.getByRole('button', { name: 'Search this chat' }).click();
  await page.getByRole('searchbox', { name: 'Search this chat' }).fill('tomorrow');
  await says(page, 'polite: Meet tomorrow at 5', 'the message found in a chat');
  check(
    await waitFor('its place', 3, () => page.getByRole('status').getByText('1 of 1', { exact: true }).isVisible()),
    'which one of how many',
  );
  await browser.close();
};

const LOOKS = [
  { name: 'light', theme: 1, contrast: 2 },
  { name: 'dark', theme: 2, contrast: 2 },
  { name: 'light, higher contrast', theme: 1, contrast: 1 },
  { name: 'dark, higher contrast', theme: 2, contrast: 1 },
];

// Shown at once: nothing half-way between two colours.
const showLook = (page, { theme, contrast }) => run(page, `
  const { chooseTheme } = await import('/web-rtc-chat/src/store/thunks/theme/chooseTheme.ts');

  store.dispatch(chooseTheme({ theme: a.theme, contrast: a.contrast, animations: 2 }));
`, { theme, contrast });

const violations = (page, options) => page.evaluate(async ({ source, how }) => {
  if (!window.axe) {
    new Function(source)();
  }

  const { violations: found } = await window.axe.run(document, { resultTypes: ['violations'], ...how });

  return found.map(({ id, nodes }) => `${id}: ${nodes.slice(0, 3).map(node => node.html.slice(0, 90)).join(' | ')}`);
}, { source: axe.source, how: options });

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

// One screen: everything in the light theme, the colours in all four.
const scan = async (page, name) => {
  await pause(100);

  for (const look of LOOKS) {
    await showLook(page, look);

    const more = look.contrast === 1;
    const found = await violations(page, look === LOOKS[0]
      ? { runOnly: TAGS }
      : { runOnly: { type: 'rule', values: [more ? 'color-contrast-enhanced' : 'color-contrast'] } });

    check(!found.length, `${name}, ${look.name}: ${found.join('; ') || 'nothing found'}`);
  }

  await shot(page, `screen-${name.replace(/\W+/g, '-')}`);
};

const closeAll = async (page) => {
  for (let i = 0; i < 5 && await page.locator('dialog[open], [role="menu"]').count(); i += 1) {
    await page.keyboard.press('Escape');
    await pause(150);
  }
};

const SETTINGS = [
  'Profile info',
  'Privacy',
  'Appearance',
  'Protection',
  'Chats and backup',
  'Calls',
  'Notifications',
  'Connections',
  'Language',
  'Formats',
  'Maps',
  'Voice to text',
  'Legal',
];

const setupScreens = async (type) => {
  const { browser, page } = await openApp(type, type.name(), { viewport: { width: 1100, height: 820 } });

  await page.getByText('Passphrase', { exact: true }).click();
  await scan(page, 'Setup');
  await page.getByRole('button', { name: /^Language/ }).click();
  await scan(page, 'Language');
  await closeAll(page);
  await page.getByRole('button', { name: /backup/i }).click();
  await scan(page, 'Restore a backup');
  await closeAll(page);

  // The unlock screen, with a wrong passphrase.
  await page.getByLabel('Passphrase', { exact: true }).last().fill('one two three four five');
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor({ timeout: 30000 });
  await scan(page, 'No contacts yet');
  await page.reload();
  await page.getByLabel('Passphrase').fill('wrong');
  await page.keyboard.press('Enter');
  await waitFor('the error', 30, async () => await page.getByRole('alert').count() === 1);
  await scan(page, 'Unlock, a wrong passphrase');
  check(
    await page.getByLabel('Passphrase').getAttribute('autocomplete') === 'current-password',
    'a password manager may fill it in',
  );
  await browser.close();
};

const windowScreens = async (type) => {
  const { browser, page } = await open(type);

  await seed(page);
  await run(page, `
    store.dispatch(chat.unreadArrived({ key: 'bob', id: 'p.bob' }));
    store.dispatch(ui.conversationSelected(null));
  `);
  await scan(page, 'The chat list');
  // As a phone shows it: the list alone.
  await page.setViewportSize({ width: 390, height: 820 });
  await scan(page, 'The chat list alone');
  await page.setViewportSize({ width: 1100, height: 820 });
  // Above the list and under it: a backup being made, and how one ended.
  await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { jobEnded, jobProgress, jobStarted } = await import('/web-rtc-chat/src/store/backup/backupSlice.ts');

    store.dispatch(jobEnded({ kind: 1, error: { key: 'restore.stopped' }, files: 2 }));
    window.showBackup = () => {
      store.dispatch(jobStarted({ kind: 0, total: 100 }));
      store.dispatch(jobProgress(40));
    };
    window.hideBackup = () => store.dispatch(jobEnded(null));
  });
  await scan(page, 'A restore that ended');
  await page.evaluate(() => window.showBackup());
  await scan(page, 'A backup being made');
  await page.evaluate(() => window.hideBackup());
  await page.getByRole('button', { name: 'Settings' }).click();
  await scan(page, 'Settings');

  for (const name of SETTINGS) {
    await closeAll(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('dialog').getByRole('button', { name }).first().click();
    await scan(page, `Settings, ${name}`);
  }

  await closeAll(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Privacy' }).click();
  await page.getByRole('dialog', { name: 'Privacy' }).getByRole('button', { name: /^Phone number/ }).click();
  await scan(page, 'Who sees the phone number');
  await page.getByRole('dialog', { name: 'Phone number' }).getByRole('button', { name: 'Except' }).click();
  await scan(page, 'Who is an exception');
  await closeAll(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Privacy' }).click();
  await page.getByRole('dialog', { name: 'Privacy' }).getByRole('button', { name: /^Deleting my messages/ }).click();
  await scan(page, 'Who can delete my messages');
  await closeAll(page);
  await page.getByRole('button', { name: 'Contacts', exact: true }).click();
  await scan(page, 'Contacts');
  await closeAll(page);
  await page.getByRole('button', { name: 'Add contact' }).click();
  await scan(page, 'Add contact');
  await page.getByRole('tab').nth(1).click();
  await scan(page, 'Add contact, a link');
  await closeAll(page);
  await browser.close();
};

const chatScreens = async (type) => {
  const { browser, page } = await open(type);

  const menu = id => page.locator(`[data-id="${id}"] [data-text]`).click({ button: 'right' });

  const pick = async (id, item) => {
    await menu(id);
    await page.getByRole('menuitem', { name: item, exact: true }).click();
  };

  await seed(page);
  await scan(page, 'Chat');
  await menu('p.two');
  await scan(page, 'Message menu');
  await page.getByRole('menuitem', { name: 'More reactions' }).click();
  await page.getByRole('button', { name: 'grinning face', exact: true }).waitFor();
  await scan(page, 'Emoji grid');
  await closeAll(page);
  await pick('p.two', 'Reply');
  await scan(page, 'Reply bar');
  await page.keyboard.press('Escape');
  await pick('one', 'Edit');
  await scan(page, 'Edit bar');
  await page.keyboard.press('Escape');
  await pick('p.two', 'Forward');
  await scan(page, 'Forward');
  await closeAll(page);
  await pick('one', 'Delete');
  await scan(page, 'Delete');
  await closeAll(page);
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await scan(page, 'Calendar');
  await closeAll(page);
  await page.getByRole('button', { name: 'Attach' }).click();
  await scan(page, 'Paper clip');
  await closeAll(page);
  await pick('p.two', 'Select');
  await scan(page, 'Selecting messages');
  check(
    await page.getByRole('checkbox', { name: 'Anna: I will bring the map', exact: true }).isChecked(),
    'while selecting, each message is a box to tick, named by who and what',
  );
  await page.keyboard.press('Escape');
  await page.locator('nav').getByRole('button', { name: 'Options for Bob' }).click();
  await scan(page, 'Chat menu');
  await page.getByRole('menuitem', { name: 'Snooze', exact: true }).click();
  await scan(page, 'Snooze');
  await page.getByRole('button', { name: 'Until I end it' }).click();
  await scan(page, 'A snoozed chat');
  await closeAll(page);
  await run(page, `
    const { infoReceived } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');

    store.dispatch(infoReceived({ id: 'anna', info: {
      firstName: 'Anna', lastName: 'Virtanen', mood: '🎨', phone: '+994501234567', about: 'Paints.', birthday: '--02-28',
    } }));
    store.dispatch(chat.peerTextReceived({ key: 'anna', id: 'p.link', text: 'See www.example.com/map' }));
    store.dispatch(chat.fileAdded({ key: 'anna', file: {
      id: 'p.photo', from: 'peer', name: 'photo.jpg', mime: 'image/jpeg', size: 1200, url: null, transferred: 1200,
      status: 1, at: Date.now(),
    } }));
  `);
  await page.getByRole('main').getByRole('button', { name: 'Anna', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  await scan(page, 'Contact info');
  await page.getByRole('dialog').getByRole('button', { name: 'Options for Anna' }).click();
  await page.getByRole('menu').waitFor();
  await scan(page, 'Contact info: its menu');
  await page.keyboard.press('Escape');

  await page.getByRole('tab', { name: 'Media', exact: true }).click();
  await page.getByRole('button', { name: /^Photo, Anna/ }).waitFor();
  await scan(page, 'Contact info: Media');
  await page.getByRole('tabpanel').getByRole('heading').getByRole('button').click();
  await page.getByRole('dialog', { name: 'Choose a month' }).getByRole('group').waitFor();
  await scan(page, 'Contact info: a month to go to');
  await page.keyboard.press('Escape');

  for (const name of ['Files', 'Voice', 'Links']) {
    await page.getByRole('tab', { name, exact: true }).click();
    await page.getByRole('button', { name: 'Show in chat' }).first().waitFor();
    await scan(page, `Contact info: ${name}`);
  }

  await closeAll(page);
  await page.locator('nav').getByRole('button', { name: 'Notes' }).click();
  await scan(page, 'Notes');
  await page.getByRole('searchbox', { name: 'Search all chats' }).fill('b');
  await page.locator('mark').first().waitFor();
  await scan(page, 'What a search found');
  await page.getByRole('listitem').getByRole('button', { name: /Hello from Bob/ }).click();
  await page.getByRole('button', { name: 'Search this chat' }).click();
  await page.getByRole('searchbox', { name: 'Search this chat' }).fill('hello');
  await page.locator('[data-id] mark').first().waitFor();
  await scan(page, 'Searching a chat');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'End the search' }).click();

  // A phone's width: the list isn't on screen.
  await page.setViewportSize({ width: 390, height: 820 });
  await run(page, `
    store.dispatch(chat.peerTextReceived({ key: 'anna', id: 'news', text: 'One more thing' }));
    store.dispatch(chat.unreadArrived({ key: 'anna', id: 'news' }));
  `);
  await page.locator('section[aria-label="Notifications"]').waitFor();
  await scan(page, 'A new message\'s banner');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Search this chat' }).waitFor();
  await scan(page, 'The menu of a chat\'s header');
  await browser.close();
};

const callScreens = async (type) => {
  const { browser, page } = await open(type);

  const start = status => call(page, `store.dispatch(call.callStarted({
    key: 'anna', status: ${status}, video: true, echoGuard: false,
  }));`);

  await seed(page);
  await start(2);
  await scan(page, 'Incoming call');
  await start(1);
  await scan(page, 'Outgoing call');
  await call(page, 'store.dispatch(call.callActive());');
  await scan(page, 'Video call');
  await run(page, 'store.dispatch(ui.conversationSelected(\'bob\'));');
  await scan(page, 'A call elsewhere');
  await browser.close();
};

const screens = (type, scanScreens) => {
  section(`Screens: ${type.name()}`);

  return scanScreens(type);
};

// A video's and a sound's player in the chat: before Play, moved on, its menu, full screen.
const playerScreens = async (type) => {
  const { browser, page } = await open(type);
  const size = { width: 640, height: 360 };

  await seed(page);
  await putFiles(page, 'anna', [
    { ...await makeFilm('film.mp4', { ...size, seconds: 20 }), frame: size },
    makeWav('song.wav'),
  ]);

  const film = page.getByRole('group', { name: 'film.mp4', exact: true });
  const song = page.getByRole('group', { name: 'song.wav', exact: true });

  const read = player => waitFor('the player ready', 15, () => player.locator('video, audio')
    .evaluate(media => media.readyState >= 2 && media.duration > 0));

  await film.waitFor();
  await read(film);
  await read(song);
  await scan(page, 'Player');

  for (const [player, name] of [[film, 'a video'], [song, 'a sound']]) {
    await player.locator('video, audio').evaluate((media) => {
      media.currentTime = 8;
    });
    await player.getByRole('button', { name: 'More' }).click();
    await page.getByRole('menu').waitFor();
    await scan(page, `Player: the menu of ${name}`);
    await closeAll(page);
  }

  await film.getByRole('button', { name: 'Full screen' }).click();
  await film.getByRole('button', { name: 'Exit full screen' }).waitFor();
  await scan(page, 'Player: full screen');
  await browser.close();
};

// Voice messages as text: before the first one, the question, the texts, a language that is missing, the windows. Then
// a video's captions, under it and over it.
const speechScreens = async (type) => {
  const { browser, page } = await newUser(type, type.name(), {
    device: { width: 1100, height: 820 },
    serviceWorkers: 'block',
    ready: context => fakeSpeech(context, {
      4: { language: 'en', words: 'Let us meet at seven near the old station.' },
      6: { language: 'az', words: 'Sabah saat on birdə görüşək.' },
      20: { language: 'en', words: 'And that was the end of our long journey home.' },
    }),
  });

  await page.getByRole('button', { name: /^Notes/ }).first().click();
  await sendNotes(page, 'notes', [4, 6].map(seconds => ({ ...makeWav(`v${seconds}.wav`, { seconds }), seconds })));

  const show = page.getByRole('button', { name: 'Show text' });

  await show.first().waitFor();
  await scan(page, 'Voice messages without a text');
  await show.first().click();
  await page.getByRole('alertdialog').waitFor();
  await scan(page, 'Show text, the first time');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Download' }).click();
  await page.locator('[data-id] [data-text]').waitFor();
  await show.click();
  await page.getByText('This sounds like Azerbaijani').waitFor();
  await scan(page, 'A text, and a language that is missing');
  await page.getByRole('button', { name: /^English/ }).click();
  await page.getByRole('dialog', { name: 'Language of this message' }).waitFor();
  await scan(page, 'The language of a message');
  await closeAll(page);
  await page.getByRole('searchbox', { name: 'Search all chats' }).fill('station');
  await page.getByRole('radiogroup', { name: 'Search in' }).waitFor();
  await scan(page, 'What was said, found');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Voice to text/ }).click();
  await page.getByRole('button', { name: /^Remove .*English/ }).waitFor();
  await scan(page, 'Voice to text, in use');
  await page.getByRole('button', { name: 'Add a language' }).click();
  await page.getByRole('button', { name: /^German/ }).waitFor();
  await scan(page, 'Add a language');
  await closeAll(page);
  await page.getByRole('searchbox', { name: 'Search all chats' }).fill('');
  await sendNotes(page, 'notes', [await makeFilm('film.mp4', { width: 640, height: 360, seconds: 20 })]);

  const film = page.getByRole('group', { name: 'film.mp4', exact: true });

  await film.waitFor();
  await waitFor('the video ready', 15, () => film.locator('video').evaluate(media => media.readyState >= 2));
  await film.locator('video').evaluate((media) => {
    media.currentTime = 8;
  });
  await film.getByRole('button', { name: 'Show captions' }).click();
  await page.locator('[class*="_captions_"] p').waitFor();
  await scan(page, 'A video with its captions');
  await film.getByRole('button', { name: 'Full screen' }).click();
  await film.getByRole('button', { name: 'Exit full screen' }).waitFor();
  await scan(page, 'Captions in full screen');
  await browser.close();
};

await runParts({
  'keyboard chromium': () => keyboard(chromium),
  'keyboard firefox': () => keyboard(firefox),
  'keyboard webkit': () => keyboard(webkit),
  'keyboard iphone': () => phone(webkit, 'iPhone 13'),
  'keyboard android': () => phone(chromium, 'Pixel 7'),
  'spoken chromium': () => spoken(chromium),
  'spoken firefox': () => spoken(firefox),
  'spoken webkit': () => spoken(webkit),
  'screens setup chromium': () => screens(chromium, setupScreens),
  'screens setup firefox': () => screens(firefox, setupScreens),
  'screens setup webkit': () => screens(webkit, setupScreens),
  'screens windows chromium': () => screens(chromium, windowScreens),
  'screens windows firefox': () => screens(firefox, windowScreens),
  'screens windows webkit': () => screens(webkit, windowScreens),
  'screens player chromium': () => screens(chromium, playerScreens),
  'screens player firefox': () => screens(firefox, playerScreens),
  'screens player webkit': () => screens(webkit, playerScreens),
  'screens speech chromium': () => screens(chromium, speechScreens),
  'screens speech firefox': () => screens(firefox, speechScreens),
  'screens speech webkit': () => screens(webkit, speechScreens),
  'screens chats chromium': () => screens(chromium, chatScreens),
  'screens chats firefox': () => screens(firefox, chatScreens),
  'screens chats webkit': () => screens(webkit, chatScreens),
  'screens calls chromium': () => screens(chromium, callScreens),
  'screens calls firefox': () => screens(firefox, callScreens),
  'screens calls webkit': () => screens(webkit, callScreens),
});
