// Archiving a contact: only the list changes. First, in one page: the backup check of the field, and a contact added
// again with a new invite staying archived. Then two browsers connected by hand-copied codes (the manual connection
// stands in for a contact, as in e2e-block): archiving from the contact's menu leaves the open chat open, takes the
// contact out of the list and shows the Archived row; their texts still arrive and are counted there (a dot when
// marked as unread by hand); the archived contacts open in the sidebar, a chat opens from there, and back (the
// button or the phone's back gesture) returns, a chat's back first; Mark all as read covers them; a call from them
// still rings (Chromium with Chromium); kept after a reload; a favourite stays one; unarchiving the last one returns
// to the list. Chromium with Chromium, then Chromium with WebKit. It reaches into the app's modules, which only the
// dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-archive.mjs [screenshot folder]
import { mkdirSync } from 'node:fs';
import { chromium, webkit } from 'playwright';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2];
const WIDE = { width: 1000, height: 700 };
const PHONE = { width: 390, height: 760 };

const { check, finish, note, problem, section } = report;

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
  await page.goto(URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
};

const user = async (type, name) => {
  // Chromium hides its addresses behind names WebKit can't look up; fake media for the call.
  const browser = await type.launch(type === chromium
    ? {
        args: [
          '--disable-features=WebRtcHideLocalIpsWithMdns',
          '--use-fake-ui-for-media-stream',
          '--use-fake-device-for-media-stream',
        ],
      }
    : {});
  const context = await newContext(browser, {
    viewport: WIDE,
    locale: 'en-GB',
    // Sharp screenshots for people to look at.
    deviceScaleFactor: SHOTS ? 2 : 1,
    ...(type === chromium ? { permissions: ['microphone', 'camera'] } : {}),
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

// One of the app's notes in a contact's chat, so it has a message and shows in the chat list.
const addNote = (page, id) => page.evaluate(async (key) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { addNotice } = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');

  store.dispatch(addNotice({ key, notice: { key: 'notice.connected' } }));
}, id);

const state = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { CallStatus } = await import('/web-rtc-chat/src/store/call/types.ts');
  const s = store.getState();
  const contact = s.contacts.list.find(c => c.id === 'peer');

  return {
    archived: contact?.archived,
    favourite: contact?.favourite,
    selected: s.ui.selected,
    archiveOpen: s.ui.archiveOpen,
    call: CallStatus[s.call.status],
    texts: (s.chat.conversations.peer ?? []).map(m => m.text).filter(Boolean),
  };
});

const run = (page, source) => page.evaluate(async (code) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const module = await import(code.path);

  return store.dispatch(module[code.name](...code.args));
}, source);

const thunk = (path, name, ...args) => ({ path: `/web-rtc-chat/src/store/thunks/${path}.ts`, name, args });

const select = (page, key) => run(page, thunk('chat/selectConversation', 'selectConversation', key));

const sendText = (page, text) => run(page, thunk('chat/sendMessage', 'sendMessage', 'peer', text));

const menuItem = async (page, contact, item) => {
  await page.getByRole('button', { name: `Options for ${contact}` }).click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
};

const row = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true });

// The backup check of the field, and a contact added again (a new invite, e.g. a new device) staying archived.
const field = async () => {
  section('The field');

  const { browser, page } = await user(chromium, 'one');

  await createIdentity(page);

  const valid = await page.evaluate(async () => {
    const { validContact } = await import('/web-rtc-chat/src/core/backup/validContact.ts');
    const contact = {
      id: 'a',
      name: 'A',
      favourite: false,
      blocked: false,
      archived: true,
      verified: false,
      safety: 's',
      identity: 'i',
      myKey: 'k',
      secrets: [],
      sendSecret: 's',
      lastConnected: null,
    };
    const without = { ...contact };

    delete without.archived;

    return {
      archived: validContact(contact),
      shown: validContact({ ...contact, archived: false }),
      missing: validContact(without),
      text: validContact({ ...contact, archived: 'yes' }),
    };
  });

  check(valid.archived && valid.shown, 'a backup\'s contact may be archived or not');
  check(!valid.missing && !valid.text, 'a backup\'s contact without the field, or with a wrong one, is refused');

  await addContact(page, 'old', 'Old');

  const again = await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { archivedSet } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
    const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
    const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
    const { saveContact } = await import('/web-rtc-chat/src/store/thunks/invite/saveContact.ts');

    store.dispatch(archivedSet({ id: 'old', archived: true }));
    contactKeys.set('new', await newContactKey());

    const id = store.dispatch(saveContact({
      id: 'new',
      name: '',
      identity: 'j',
      secret: 't'.repeat(43),
      safety: 't',
      replaceId: 'old',
    }));
    const contact = store.getState().contacts.list.find(c => c.id === id);

    return { id, archived: contact?.archived, identity: contact?.identity };
  });

  check(again.id === 'old' && again.identity === 'j', 'a new invite from them replaces the contact');
  check(again.archived === true, 'and the contact stays archived');

  await browser.close();
};

const flow = async (type, name) => {
  section(`Chromium with ${name}`);

  const a = await user(chromium, 'A');
  const b = await user(type, 'B');
  const calls = type === chromium;

  await createIdentity(a.page);
  await createIdentity(b.page);
  await connect(a.page, b.page);
  await addContact(a.page, 'alice', 'Alice', true);
  await addContact(a.page, 'bob', 'Bob');
  await addNote(a.page, 'alice');
  await addNote(a.page, 'bob');
  await addContact(a.page, 'peer', 'Peer');
  await moveSession(a.page);
  await addContact(b.page, 'peer', 'Me');
  await moveSession(b.page);
  await select(a.page, 'peer');
  await select(b.page, 'peer');

  await sendText(b.page, 'Before archiving');
  check(
    await waitFor('first text', 10, async () => (await state(a.page)).texts.includes('Before archiving')),
    'connected: a text arrives',
  );

  // Archiving, from the contact's menu: not asked.
  await a.page.getByRole('button', { name: 'Options for Peer' }).click();
  check(await a.page.getByRole('menuitem', { name: 'Archive', exact: true }).count() === 1, 'the menu offers Archive');
  await shot(a.page, `${name}-1-menu`);
  await a.page.getByRole('menuitem', { name: 'Archive', exact: true }).click();

  const archived = await state(a.page);

  check(archived.archived === true, 'the contact is archived, without a question');
  check(archived.selected === 'peer', 'the open chat stays open');
  check(await row(a.page, 'Peer').count() === 0, 'the contact leaves the list');
  check(await row(a.page, 'Archived').count() === 1, 'the Archived row shows');
  check(await row(a.page, 'Alice').count() === 1 && await row(a.page, 'Bob').count() === 1, 'the others stay');
  await shot(a.page, `${name}-2-archived`);

  // Their texts still come, counted on the Archived row.
  await select(a.page, 'bob');
  await sendText(b.page, 'One');
  await sendText(b.page, 'Two');
  check(
    await waitFor('texts while archived', 10, async () => (await state(a.page)).texts.includes('Two')),
    'their texts still arrive',
  );
  check(
    await waitFor('count', 5, async () => await row(a.page, 'Archived, 2 unread').count() === 1),
    'the Archived row counts them',
  );
  await shot(a.page, `${name}-3-count`);

  // The archived contacts, in the sidebar.
  await row(a.page, 'Archived, 2 unread').click();
  check((await state(a.page)).archiveOpen, 'the Archived row opens the archived contacts');
  check(await row(a.page, 'Peer, 2 unread').count() === 1, 'there the contact shows with its count');
  check(await row(a.page, 'Alice').count() === 0 && await row(a.page, 'Bob').count() === 0, 'and only archived ones');
  check(await a.page.getByRole('heading', { name: 'Archived' }).count() === 1, 'under the title Archived');
  await shot(a.page, `${name}-4-archive`);

  await a.page.goBack();
  check(
    await waitFor('back', 5, async () => !(await state(a.page)).archiveOpen),
    'the browser\'s back returns to the list',
  );
  await row(a.page, 'Archived, 2 unread').click();
  await a.page.getByRole('button', { name: 'Back to contacts' }).click();
  check(!(await state(a.page)).archiveOpen, 'so does the back button');

  // Marked as unread by hand: a dot.
  await row(a.page, 'Archived, 2 unread').click();
  await row(a.page, 'Peer, 2 unread').click();
  check((await state(a.page)).selected === 'peer', 'a chat opens from the archived contacts');
  check(await row(a.page, 'Peer').count() === 1, 'its count clears');
  await menuItem(a.page, 'Peer', 'Mark as unread');
  await select(a.page, 'bob');
  await a.page.getByRole('button', { name: 'Back to contacts' }).click();
  check(await row(a.page, 'Archived, unread').count() === 1, 'a chat marked as unread gives the Archived row a dot');
  await shot(a.page, `${name}-5-dot`);

  // Mark all as read covers the archived chats.
  await sendText(b.page, 'Three');
  await waitFor('third text', 10, async () => await row(a.page, 'Archived, 1 unread').count() === 1);
  await a.page.getByRole('button', { name: 'Mark all as read' }).click();
  check(await row(a.page, 'Archived').count() === 1, 'Mark all as read clears the archived chats too');

  // On a phone: a chat opened from the archived contacts goes back to them first.
  await a.page.setViewportSize(PHONE);
  await select(a.page, null);
  await pause(300);
  await shot(a.page, `${name}-6-phone-list`);
  await row(a.page, 'Archived').click();
  await shot(a.page, `${name}-7-phone-archive`);
  await row(a.page, 'Peer').click();
  await shot(a.page, `${name}-8-phone-chat`);
  await a.page.goBack();

  const phoneBack = await waitFor('chat closed', 5, async () => (await state(a.page)).selected === null);

  check(phoneBack && (await state(a.page)).archiveOpen, 'back from the chat returns to the archived contacts');
  await a.page.goBack();
  check(
    await waitFor('archive closed', 5, async () => !(await state(a.page)).archiveOpen),
    'and back again to the list',
  );
  await a.page.setViewportSize(WIDE);

  // A call from them still rings.
  if (calls) {
    await b.page.getByRole('button', { name: 'Audio call' }).click();
    check(
      await waitFor('ringing', 15, async () => (await state(a.page)).call === 'Incoming'),
      'a call from them still rings',
    );
    check(
      await a.page.getByRole('region', { name: 'Call' }).getByText('Incoming call from Peer').isVisible(),
      'with the banner, as for any chat not open',
    );
    await shot(a.page, `${name}-9-call`);
    await a.page.getByRole('button', { name: /Incoming call from Peer/ }).click();
    await a.page.getByRole('button', { name: 'Decline' }).first().click();
    await waitFor('call over', 10, async () => (await state(a.page)).call === 'Idle');
  }

  // Kept after a reload.
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();

  const reloaded = await state(a.page);

  check(reloaded.archived === true, 'still archived after a reload');
  check(await row(a.page, 'Archived').count() === 1 && await row(a.page, 'Peer').count() === 0, 'the list too');

  // A favourite stays one.
  await row(a.page, 'Archived').click();
  await menuItem(a.page, 'Peer', 'Add to favourites');
  check(await row(a.page, 'Peer').count() === 1, 'an archived favourite stays among the archived');

  // Unarchiving the last one returns to the list.
  await menuItem(a.page, 'Peer', 'Unarchive');

  const back = await state(a.page);

  check(back.archived === false && !back.archiveOpen, 'unarchiving the last one returns to the list');
  check(await row(a.page, 'Archived').count() === 0, 'the Archived row is gone');
  check(back.favourite === true, 'still a favourite');
  check(
    await a.page.getByRole('navigation').getByText('Favourites').count() === 1
    && await row(a.page, 'Peer').count() === 1,
    'back in the list, among the favourites',
  );
  await shot(a.page, `${name}-10-unarchived`);

  await a.browser.close();
  await b.browser.close();
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await field();
await flow(chromium, 'chromium');
await flow(webkit, 'webkit');

finish();
