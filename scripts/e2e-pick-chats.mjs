// Selecting several chats in the chat list. First, in one page in Chromium, Firefox and WebKit: the list in the order
// of each chat's newest message (favourites as their own group), with no dragging; a Ctrl- or Cmd-click, or the menu's
// Select, starts selecting; a click ticks or unticks, the last one ends it, and so do X, Escape and the back gesture;
// then everything a chat's menu does, done to all of them: Mark as read or unread, Rename only for one, favourites,
// Archive and Unarchive (in the archived view too, the Archived row and its back button out of reach meanwhile),
// Block (only those not blocked yet, asked with their names when one) and Unblock, Delete chat (Delete for everyone
// telling which ones it can't reach) and Delete contact, each question in the singular for one and the plural for
// several. Then on an iPhone and an Android phone: a long press selects, a short tap opens, a finger that moves
// scrolls; and in Arabic. Last, two browsers (the manual connection standing in for a contact, as in e2e-archive):
// Delete chat for everyone of a connected contact and a blocked one together. Chromium with Chromium, then with
// WebKit.
//   npm run e2e -- pick-chats [--shots=folder]
import { mkdirSync } from 'node:fs';
import { chromium, devices, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const SHOTS = process.argv[2];
const WIDE = { width: 1000, height: 700 };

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
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const createIdentity = async (page) => {
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
};

const user = async (type, name, device = { viewport: WIDE }) => {
  // Chromium hides its addresses behind names WebKit can't look up.
  const browser = await type.launch(type === chromium
    ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : {});
  const context = await newContext(browser, {
    locale: 'en-GB',
    ...device,
    // Sharp screenshots for people to look at.
    ...(SHOTS && !device.isMobile ? { deviceScaleFactor: 2 } : {}),
  });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));

  return { browser, context, page };
};

const connect = async (a, b) => {
  const code = page => page.waitForFunction(() => document.querySelectorAll('textarea')[1]?.value.length > 10)
    .then(() => page.locator('textarea').nth(1).inputValue());

  for (const page of [a, b]) {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Connections', exact: true }).click();
    await page.getByRole('button', { name: 'Connect manually' }).click();
  }

  await a.getByRole('button', { name: 'Host' }).click();
  await b.locator('textarea').first().fill(await code(a));
  await b.getByRole('button', { name: 'Join' }).click();
  await a.locator('textarea').first().fill(await code(b));
  await a.getByRole('button', { name: 'Connect', exact: true }).click();
  await a.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
  await b.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
};

// The manual connection's session moved under the contact `peer`, shown as connected, so it acts as that contact's
// connection.
const moveSession = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { sessionStatusChanged } = await import('/web-rtc-chat/src/store/sessions/sessionsSlice.ts');
  const { SessionStatus } = await import('/web-rtc-chat/src/store/sessions/types.ts');
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const { closeSession } = await import('/web-rtc-chat/src/core/webrtc/closeSession.ts');
  const own = sessions.get('peer');
  const session = sessions.get('manual');

  if (own) {
    closeSession(own);
  }

  sessions.delete('manual');
  session.key = 'peer';
  sessions.set('peer', session);
  store.dispatch(sessionStatusChanged({ key: 'peer', status: SessionStatus.Connected }));
});

// A contact with its own key; nothing connects to it.
const addContact = (page, id, name, favourite = false) => page.evaluate(async (contact) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set(contact.id, key);
  store.dispatch(contactAdded({
    id: contact.id,
    name: contact.name,
    favourite: contact.favourite,
    blocked: false,
    archived: false,
    verified: true,
    safety: 'test',
    identity: 'x',
    myKey: key.publicKey,
    secrets: [contact.id.padEnd(43, 's')],
    sendSecret: contact.id.padEnd(43, 's'),
    lastConnected: null,
  }));
}, { id, name, favourite });

// One of the app's notes in a contact's chat, so it has a newest message and shows in the chat list; a moment apart,
// so the order is clear.
const addNote = async (page, id) => {
  await pause(20);
  await page.evaluate(async (key) => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { addNotice } = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');

    store.dispatch(addNotice({ key, notice: { key: 'notice.connected' } }));
  }, id);
};

const state = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const s = store.getState();

  return {
    picking: s.ui.chatPicking,
    selected: s.ui.selected,
    archiveOpen: s.ui.archiveOpen,
    contacts: Object.fromEntries(s.contacts.list.map(c => [c.id, {
      favourite: c.favourite,
      archived: c.archived,
      blocked: c.blocked,
      messages: (s.chat.conversations[c.id] ?? []).length,
      texts: (s.chat.conversations[c.id] ?? []).map(m => m.text).filter(Boolean),
    }])),
  };
});

const run = (page, source) => page.evaluate(async (code) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const module = await import(code.path);

  return store.dispatch(module[code.name](...code.args));
}, source);

const thunk = (path, name, ...args) => ({ path: `/web-rtc-chat/src/${path}`, name, args });

const select = (page, key) => run(page, thunk('store/thunks/chat/selectConversation.ts', 'selectConversation', key));

const sendText = (page, text) => run(page, thunk('store/thunks/chat/sendMessage.ts', 'sendMessage', 'peer', text));

// A chat's row in the list, found by what it reads out ("Ali", "Ali, unread"): a button, or a checkbox while chats
// are selected.
const row = (page, label) => page.locator(`nav [aria-label="${label}"]`);

// The chats shown, top to bottom, with the groups' titles.
const shown = page => page.evaluate(() => [...document.querySelectorAll('nav h2, nav [aria-label]')]
  .map(el => (el.tagName === 'H2' ? `# ${el.textContent}` : el.getAttribute('aria-label')))
  .filter(label => !label.startsWith('Options for')));

const bar = page => page.getByText(/^\d+ selected$/);

const menuItem = async (page, contact, item) => {
  await page.getByRole('button', { name: `Options for ${contact}` }).click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
};

// The selected chats' menu, and what it offers.
const more = async (page) => {
  await page.getByRole('button', { name: 'More actions' }).click();

  return page.locator('[role="menu"] > [role="menuitem"]').allTextContents();
};

const closeMore = page => page.getByRole('button', { name: 'More actions' }).click();

// Ticks chats with Ctrl-click (the first starts the selection), or Cmd-click on Apple's engine.
const tick = async (page, ...labels) => {
  const modifiers = [page.context().browser().browserType().name() === 'webkit' ? 'Meta' : 'Control'];

  for (const label of labels) {
    await row(page, label).click({ modifiers });
  }
};

const question = page => page.locator('dialog[open]');

const flow = async (type, name) => {
  section(`The list and selecting: ${name}`);

  const { browser, page } = await user(type, name);

  await createIdentity(page);
  await addContact(page, 'ali', 'Ali');
  await addContact(page, 'bea', 'Bea');
  await addContact(page, 'cem', 'Cem', true);
  await addContact(page, 'dan', 'Dan');
  await addNote(page, 'ali');
  await addNote(page, 'bea');
  await addNote(page, 'cem');
  await row(page, 'Cem').waitFor();

  // The order: favourites first, each group newest message first.
  check(
    JSON.stringify(await shown(page)) === JSON.stringify(['# Favourites', 'Cem', '# Contacts', 'Bea', 'Ali']),
    'the list: favourites, then the others, newest message first; a contact without messages left out',
  );
  await addNote(page, 'ali');
  check(
    await waitFor('Ali up', 5, async () => (await shown(page)).join() === '# Favourites,Cem,# Contacts,Ali,Bea'),
    'a new message moves its chat to the top of its group',
  );
  await select(page, 'dan');
  check((await shown(page))[3] === 'Dan', 'the open chat without messages is on top of its group');
  await select(page, null);

  // No dragging: a mouse pressed on a row and moved over another changes nothing.
  const beaBox = await row(page, 'Bea').boundingBox();
  const aliBox = await row(page, 'Ali').boundingBox();

  await page.mouse.move(beaBox.x + 40, beaBox.y + beaBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(aliBox.x + 40, aliBox.y - 10, { steps: 8 });
  await page.mouse.up();
  check((await shown(page)).join() === '# Favourites,Cem,# Contacts,Ali,Bea', 'rows can\'t be dragged');
  await select(page, null);

  // Starting, ticking, ending.
  await tick(page, 'Ali');

  let now = await state(page);

  check(JSON.stringify(now.picking) === '["ali"]', 'a Ctrl- or Cmd-click starts selecting with that chat');
  check(now.selected === null, 'and opens nothing');
  check(await bar(page).textContent() === '1 selected', 'the bar says how many');
  check(await page.getByRole('button', { name: 'Settings' }).count() === 0, 'in place of the sidebar\'s header');
  check(await row(page, 'Ali').getAttribute('aria-checked') === 'true', 'the row is a ticked checkbox');
  check(await page.getByRole('button', { name: /^Options for/ }).count() === 0, 'the rows\' menus give way to ticks');
  await row(page, 'Bea').click();
  check(JSON.stringify((await state(page)).picking) === '["ali","bea"]', 'then a click ticks another');
  check(await bar(page).textContent() === '2 selected', 'the bar counts it');
  await shot(page, `${name}-1-selected`);
  await row(page, 'Ali').click();
  check(JSON.stringify((await state(page)).picking) === '["bea"]', 'and unticks one');
  await row(page, 'Bea').click();
  now = await state(page);
  check(now.picking === null && now.selected === null, 'unticking the last one ends it, opening nothing');
  check(await page.getByRole('button', { name: 'Settings' }).count() === 1, 'the header comes back');

  await menuItem(page, 'Ali', 'Select');
  check(JSON.stringify((await state(page)).picking) === '["ali"]', 'the menu\'s Select starts it');
  await page.keyboard.press('Escape');
  check((await state(page)).picking === null, 'Escape ends it');
  await tick(page, 'Ali');
  await page.getByRole('button', { name: 'Clear selection' }).click();
  check((await state(page)).picking === null, 'so does X');
  await select(page, 'cem');
  await tick(page, 'Ali');
  await page.goBack();
  check(
    await waitFor('back', 5, async () => (await state(page)).picking === null),
    'the back gesture ends it',
  );
  check((await state(page)).selected === 'cem', 'and the open chat stays open');
  await select(page, null);

  // What the bar and its menu offer.
  await tick(page, 'Ali');

  let offered = await more(page);

  check(offered.includes('Rename'), 'with one chat, Rename is offered');
  check(offered.includes('Delete contact'), 'and Delete contact, in the singular');
  await closeMore(page);
  await row(page, 'Bea').click();
  offered = await more(page);
  check(!offered.includes('Rename'), 'with several, not');
  check(
    ['Mark as unread', 'Add to favourites', 'Block', 'Delete contacts'].every(item => offered.includes(item)),
    'the menu has the rest of a chat\'s menu, Delete contacts counting them',
  );
  check(
    await page.getByRole('button', { name: 'Archive', exact: true }).count() === 1
    && await page.getByRole('button', { name: 'Delete chats', exact: true }).count() === 1,
    'Archive and Delete chats are buttons on the bar, the words counting them',
  );
  await shot(page, `${name}-2-menu`);

  // Favourites.
  await page.getByRole('menuitem', { name: 'Add to favourites' }).click();
  now = await state(page);
  check(now.contacts.ali.favourite && now.contacts.bea.favourite, 'Add to favourites, for both');
  check(now.picking === null, 'and the selection ends');
  check(
    (await shown(page)).join() === '# Favourites,Ali,Cem,Bea',
    'the favourites in the order of their newest messages',
  );
  await tick(page, 'Ali', 'Cem');
  offered = await more(page);
  check(offered.includes('Remove from favourites'), 'all favourites: Remove from favourites');
  await page.getByRole('menuitem', { name: 'Remove from favourites' }).click();
  now = await state(page);
  check(!now.contacts.ali.favourite && !now.contacts.cem.favourite && now.contacts.bea.favourite, 'removed from both');
  await tick(page, 'Ali', 'Bea');
  offered = await more(page);
  check(offered.includes('Add to favourites'), 'some favourites: Add to favourites');
  await page.getByRole('menuitem', { name: 'Add to favourites' }).click();
  await tick(page, 'Ali', 'Bea');
  await more(page);
  await page.getByRole('menuitem', { name: 'Remove from favourites' }).click();

  // Read and unread.
  await tick(page, 'Ali', 'Bea');
  check(await page.getByRole('button', { name: 'Mark as read' }).count() === 0, 'nothing unread: no Mark as read');
  await more(page);
  await page.getByRole('menuitem', { name: 'Mark as unread' }).click();
  check(
    await row(page, 'Ali, unread').count() === 1 && await row(page, 'Bea, unread').count() === 1,
    'Mark as unread, for both',
  );
  await tick(page, 'Ali, unread', 'Bea, unread');
  await page.getByRole('button', { name: 'Mark as read' }).click();
  check(await row(page, 'Ali').count() === 1 && await row(page, 'Bea').count() === 1, 'Mark as read, for both');

  // Archive and Unarchive.
  await tick(page, 'Ali', 'Bea');
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  now = await state(page);
  check(now.contacts.ali.archived && now.contacts.bea.archived && now.picking === null, 'Archive, for both');
  check((await shown(page)).join() === 'Archived,Cem', `they leave the list: ${await shown(page)}`);
  await tick(page, 'Cem');
  check(await row(page, 'Archived').isDisabled(), 'while selecting, the Archived row can\'t be opened');
  await page.keyboard.press('Escape');
  await row(page, 'Archived').click();
  await tick(page, 'Ali');
  check(
    await page.getByRole('button', { name: 'Back to contacts' }).count() === 0,
    'the archived view stays meanwhile',
  );
  await row(page, 'Bea').click();
  check(await page.getByRole('button', { name: 'Archive', exact: true }).count() === 0, 'there it is Unarchive');
  await shot(page, `${name}-3-archived`);
  await page.getByRole('button', { name: 'Unarchive', exact: true }).click();
  now = await state(page);
  check(!now.contacts.ali.archived && !now.contacts.bea.archived, 'Unarchive, for both');
  check(!now.archiveOpen && now.picking === null, 'back in the list, the last ones gone');

  // Block and Unblock.
  await menuItem(page, 'Ali', 'Block');
  await question(page).getByRole('button', { name: 'Block', exact: true }).click();
  await tick(page, 'Ali, blocked', 'Bea');
  offered = await more(page);
  check(offered.includes('Block') && !offered.includes('Unblock'), 'one blocked: Block, for the other');
  await page.getByRole('menuitem', { name: 'Block' }).click();
  check(await question(page).getByText('Block Bea?').count() === 1, 'asked with the one name it blocks');
  await question(page).getByRole('button', { name: 'Block', exact: true }).click();
  now = await state(page);
  check(now.contacts.ali.blocked && now.contacts.bea.blocked && now.picking === null, 'both blocked');
  await tick(page, 'Ali, blocked', 'Bea, blocked');
  offered = await more(page);
  check(offered.includes('Unblock'), 'all blocked: Unblock');
  await page.getByRole('menuitem', { name: 'Unblock' }).click();
  now = await state(page);
  check(!now.contacts.ali.blocked && !now.contacts.bea.blocked, 'Unblock, for both, without a question');

  await tick(page, 'Ali', 'Bea');
  await more(page);
  await page.getByRole('menuitem', { name: 'Block' }).click();
  check(await question(page).getByText('Block 2 contacts?').count() === 1, 'two: "Block 2 contacts?"');
  await question(page).getByText('Delete chat', { exact: true }).click();
  check(
    await question(page).getByText(/^The chats are deleted on this device only\./).count() === 1,
    'Delete chat ticked: the plural text',
  );
  await shot(page, `${name}-4-block`);
  await question(page).getByRole('button', { name: 'Cancel' }).click();
  check(JSON.stringify((await state(page)).picking) === '["ali","bea"]', 'Cancel keeps the selection');

  // Delete chat.
  await page.getByRole('button', { name: 'Delete chats', exact: true }).click();
  check(await question(page).getByText('Delete 2 chats?').count() === 1, 'two: "Delete 2 chats?"');
  await question(page).getByText('Delete for everyone').click();
  check(
    await question(page).getByText(/on this device and on the other ones/).count() === 1,
    'Delete for everyone ticked: its plural text',
  );
  await question(page).getByText('Delete for everyone').click();
  await shot(page, `${name}-5-delete-chats`);
  await question(page).getByRole('button', { name: 'Delete', exact: true }).click();
  now = await state(page);
  check(now.contacts.ali && now.contacts.bea && !now.contacts.ali.messages && !now.contacts.bea.messages, 'both '
  + 'chats deleted, the contacts kept');
  check((await shown(page)).join() === 'Cem', `they leave the list: ${await shown(page)}`);

  await addNote(page, 'ali');
  await addNote(page, 'bea');
  await menuItem(page, 'Bea', 'Block');
  await question(page).getByRole('button', { name: 'Block', exact: true }).click();
  await tick(page, 'Ali', 'Bea, blocked');
  await page.getByRole('button', { name: 'Delete chats', exact: true }).click();
  await question(page).getByText('Delete for everyone').click();
  check(
    await question(page).getByText(/blocked contacts are deleted on this device only/).count() === 1,
    'one of them blocked: Delete for everyone says its chat goes from this device only',
  );
  await question(page).getByRole('button', { name: 'Cancel' }).click();
  await page.keyboard.press('Escape');
  await menuItem(page, 'Bea', 'Unblock');

  await tick(page, 'Cem');
  await page.getByRole('button', { name: 'Delete chat', exact: true }).click();
  check(await question(page).getByText('Delete the chat with Cem?').count() === 1, 'one: asked with its name');
  await question(page).getByRole('button', { name: 'Cancel' }).click();
  await page.keyboard.press('Escape');

  // Delete contact.
  await tick(page, 'Ali', 'Bea');
  await more(page);
  await page.getByRole('menuitem', { name: 'Delete contacts' }).click();
  check(await question(page).getByText('Delete 2 contacts?').count() === 1, 'two: "Delete 2 contacts?"');
  await shot(page, `${name}-6-delete-contacts`);
  await question(page).getByRole('button', { name: 'Delete', exact: true }).click();
  now = await state(page);
  check(!now.contacts.ali && !now.contacts.bea && now.contacts.cem, 'both contacts deleted, the other kept');
  check(now.picking === null, 'and the selection ends');

  // Kept: the order after a reload.
  await addContact(page, 'eda', 'Eda');
  await addNote(page, 'eda');
  await addNote(page, 'dan');
  await page.evaluate(async () => {
    const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

    await historySaver.flush();
  });
  await pause(500);
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  await row(page, 'Dan').waitFor();
  check((await shown(page)).join() === 'Dan,Eda,Cem', `the order after a reload: ${await shown(page)}`);

  await browser.close();
};

// Presses with a finger on a row for `ms`, moving `move` px down halfway: pointer events as a phone sends them, then
// the click a tap gets (none after a move: the phone scrolls).
const press = (page, label, ms, move = 0) => page.evaluate(async ({ selector, wait, down }) => {
  const target = document.querySelector(selector);
  const box = target.getBoundingClientRect();
  const x = box.x + 60;
  const y = box.y + box.height / 2;

  const init = dy => ({
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerType: 'touch',
    isPrimary: true,
    pointerId: 7,
    clientX: x,
    clientY: y + dy,
  });

  target.dispatchEvent(new PointerEvent('pointerdown', init(0)));
  await new Promise(resolve => setTimeout(resolve, 100));

  if (down) {
    target.dispatchEvent(new PointerEvent('pointermove', init(down)));
  }

  await new Promise(resolve => setTimeout(resolve, wait - 100));
  target.dispatchEvent(new PointerEvent(down ? 'pointercancel' : 'pointerup', init(down)));

  if (!down) {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
  }
}, { selector: `nav [aria-label="${label}"]`, wait: ms, down: move });

const phone = async (label, type, device, language = null) => {
  section(`On a phone: ${label}`);

  const { browser, page } = await user(type, label, device);

  await createIdentity(page);

  const names = language ? ['سارة', 'عمر', 'ليلى', 'نور'] : ['Sara Lee', 'Omar', 'Layla', 'Noor'];

  for (const [i, n] of names.entries()) {
    await addContact(page, `c${i}`, n, i === 0);
    await addNote(page, `c${i}`);
  }

  if (language) {
    await page.evaluate(async (code) => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');

      await store.dispatch(setLanguage(code));
    }, language);
  }

  await row(page, names[1]).waitFor();
  await press(page, names[1], 200);
  check((await state(page)).selected === 'c1', 'a short tap opens the chat');
  await select(page, null);
  await row(page, names[1]).waitFor();
  await press(page, names[1], 700, 30);
  check((await state(page)).picking === null, 'a finger that moves scrolls: nothing selected');
  await press(page, names[1], 700);

  const now = await state(page);

  check(JSON.stringify(now.picking) === '["c1"]', 'a long press selects the chat');
  check(now.selected === null, 'and opens nothing');
  await press(page, names[3], 150);
  check(JSON.stringify((await state(page)).picking) === '["c1","c3"]', 'then a tap ticks another');
  await shot(page, `phone-${label}-1-selected`);

  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  check(fits, 'nothing wider than the screen');

  if (!language) {
    await page.getByRole('button', { name: 'More actions' }).click();
    await shot(page, `phone-${label}-2-menu`);
    await page.getByRole('menuitem', { name: 'Delete contacts' }).click();
    await shot(page, `phone-${label}-3-question`);
    await question(page).getByRole('button', { name: 'Cancel' }).click();
    await page.goBack();
    check(
      await waitFor('back', 5, async () => (await state(page)).picking === null),
      'the back gesture ends the selection',
    );
  }

  await browser.close();
};

const together = async (type, name) => {
  section(`Delete for everyone: Chromium with ${name}`);

  const a = await user(chromium, 'A');
  const b = await user(type, 'B');

  await createIdentity(a.page);
  await createIdentity(b.page);
  await connect(a.page, b.page);
  await addContact(a.page, 'peer', 'Peer');
  await moveSession(a.page);
  await addContact(b.page, 'peer', 'Me');
  await moveSession(b.page);
  await select(a.page, 'peer');
  await select(b.page, 'peer');
  await addContact(a.page, 'gone', 'Gone');
  await addNote(a.page, 'gone');
  await menuItem(a.page, 'Gone', 'Block');
  await question(a.page).getByRole('button', { name: 'Block', exact: true }).click();

  await sendText(b.page, 'From them');
  await sendText(a.page, 'From us');
  check(
    await waitFor('texts', 15, async () => (await state(b.page)).contacts.peer.texts.length === 2
      && (await state(a.page)).contacts.peer.texts.length === 2),
    'connected: texts both ways',
  );
  await select(a.page, null);

  await tick(a.page, 'Peer', 'Gone, blocked');
  await a.page.getByRole('button', { name: 'Delete chats', exact: true }).click();
  await question(a.page).getByText('Delete for everyone').click();
  await question(a.page).getByRole('button', { name: 'Delete', exact: true }).click();

  const ours = await state(a.page);

  check(!ours.contacts.peer.messages && !ours.contacts.gone.messages, 'both chats deleted here');
  check(
    await waitFor('their chat', 15, async () => (await state(b.page)).contacts.peer.texts.length === 0),
    'the connected one\'s chat deleted on their device too',
  );
  check(
    await waitFor('confirmed', 10, () => a.page.evaluate(async () => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');

      return store.getState().contacts.list.every(c => !c.clearChat || c.id === 'gone');
    })),
    'and confirmed; the blocked one is asked nothing',
  );
  check(
    await a.page.evaluate(async () => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');

      return !store.getState().contacts.list.find(c => c.id === 'gone').clearChat;
    }),
    'the blocked one\'s chat went from this device only',
  );

  await a.browser.close();
  await b.browser.close();
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await runParts({
  'flow chromium': () => flow(chromium, 'chromium'),
  'flow firefox': () => flow(firefox, 'firefox'),
  'flow webkit': () => flow(webkit, 'webkit'),
  'phone iphone': () => phone('iphone', webkit, devices['iPhone 13']),
  'phone android': () => phone('android', chromium, devices['Pixel 7']),
  'phone arabic': () => phone('arabic', chromium, devices['Pixel 7'], 'ar'),
  'pair chromium': () => together(chromium, 'chromium'),
  'pair webkit': () => together(webkit, 'webkit'),
});
