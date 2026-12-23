// Blocking a contact without deleting them. First, in one page: the backup check of the field, and a contact added
// again with a new invite staying blocked. Then two browsers connected by hand-copied codes (the manual connection
// stands in for a contact, as in e2e-last-connected): blocking from the contact's menu (asked first, with Delete chat
// and Delete for everyone under it to tick) ends a call (Chromium with Chromium) and the connection, stops listening on
// their mailboxes and connecting to them, shows the mark in the list and the bar in place of the composer, offers
// neither Reply nor calls, keeps their messages out, and stays after a reload; unblocking listens and tries to connect
// again, and what they sent meanwhile comes once connected; then Block with Delete chat ticked empties our chat only.
// Chromium with Chromium, then Chromium with WebKit. It reaches into the app's modules, which only the dev server
// serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-block.mjs [screenshot folder]
import { mkdirSync } from 'node:fs';
import { chromium, webkit } from 'playwright';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2];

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

const user = async (type, name, options = {}) => {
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
    viewport: { width: 1000, height: 700 },
    locale: 'en-GB',
    // Sharp screenshots for people to look at.
    deviceScaleFactor: SHOTS ? 2 : 1,
    ...(type === chromium ? { permissions: ['microphone', 'camera'] } : {}),
    ...options,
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

// The manual connection's session moved under the contact `peer` (any attempt of its own closed first), shown as
// connected, so it acts as that contact's connection.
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

// A verified contact named `name`, with the manual connection as theirs.
const pretendContact = (page, name) => page.evaluate(async (contactName) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set('peer', key);
  store.dispatch(contactAdded({
    id: 'peer',
    name: contactName,
    favourite: false,
    blocked: false,
    archived: false,
    verified: true,
    safety: 'test',
    identity: 'x',
    myKey: key.publicKey,
    secrets: ['s'.repeat(43)],
    sendSecret: 's'.repeat(43),
    lastConnected: null,
  }));
}, name).then(() => moveSession(page));

const state = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const { routes, RouteKind } = await import('/web-rtc-chat/src/core/signaling/routes.ts');
  const { CallStatus } = await import('/web-rtc-chat/src/store/call/types.ts');
  const { SessionStatus } = await import('/web-rtc-chat/src/store/sessions/types.ts');
  const s = store.getState();
  const contact = s.contacts.list.find(c => c.id === 'peer');

  return {
    blocked: contact?.blocked,
    status: SessionStatus[s.sessions.status.peer ?? SessionStatus.Idle],
    session: sessions.has('peer'),
    listening: [...routes.values()].some(route => route.kind === RouteKind.Contact && route.id === 'peer'),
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

const select = page => run(page, thunk('chat/selectConversation', 'selectConversation', 'peer'));

const sendText = (page, text) => run(page, thunk('chat/sendMessage', 'sendMessage', 'peer', text));

// The backup check of the field, and a contact added again (a new invite, e.g. a new device) staying blocked.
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
      blocked: true,
      archived: false,
      verified: false,
      safety: 's',
      identity: 'i',
      myKey: 'k',
      secrets: [],
      sendSecret: 's',
      lastConnected: null,
    };
    const without = { ...contact };

    delete without.blocked;

    return {
      blocked: validContact(contact),
      unblocked: validContact({ ...contact, blocked: false }),
      missing: validContact(without),
      text: validContact({ ...contact, blocked: 'yes' }),
    };
  });

  check(valid.blocked && valid.unblocked, 'a backup\'s contact may be blocked or not');
  check(!valid.missing && !valid.text, 'a backup\'s contact without the field, or with a wrong one, is refused');

  const again = await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { contactAdded, blockedSet } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
    const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
    const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
    const { saveContact } = await import('/web-rtc-chat/src/store/thunks/invite/saveContact.ts');
    const first = await newContactKey();
    const second = await newContactKey();

    contactKeys.set('old', first);
    store.dispatch(contactAdded({
      id: 'old',
      name: 'Old',
      favourite: false,
      blocked: false,
      archived: false,
      verified: false,
      safety: 's',
      identity: 'i',
      myKey: first.publicKey,
      secrets: ['s'.repeat(43)],
      sendSecret: 's'.repeat(43),
      lastConnected: null,
    }));
    store.dispatch(blockedSet({ id: 'old', blocked: true }));
    contactKeys.set('new', second);

    const id = store.dispatch(saveContact({
      id: 'new',
      name: '',
      identity: 'j',
      secret: 't'.repeat(43),
      safety: 't',
      replaceId: 'old',
    }));
    const contact = store.getState().contacts.list.find(c => c.id === id);

    return { id, blocked: contact?.blocked, identity: contact?.identity };
  });

  check(again.id === 'old' && again.identity === 'j', 'a new invite from them replaces the contact');
  check(again.blocked === true, 'and the contact stays blocked');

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
  await pretendContact(a.page, 'Peer');
  await pretendContact(b.page, 'Me');
  await select(a.page);
  await select(b.page);

  await sendText(a.page, 'Before blocking');
  check(
    await waitFor('first text', 10, async () => (await state(b.page)).texts.includes('Before blocking')),
    'connected: a text arrives',
  );
  await sendText(b.page, 'Hello back');
  await waitFor('their text', 10, async () => (await state(a.page)).texts.includes('Hello back'));
  check((await state(a.page)).listening, 'before blocking we listen on their mailboxes');

  if (calls) {
    await a.page.getByRole('button', { name: 'Audio call' }).click();
    await b.page.getByRole('button', { name: 'Accept', exact: true }).click();
    check(
      await waitFor('call', 15, async () => (await state(a.page)).call === 'Active'),
      `a call is on (A: ${(await state(a.page)).call})`,
    );
  }

  // Blocking, from the contact's menu: asked first.
  await a.page.getByRole('button', { name: 'Options for Peer' }).click();
  check(await a.page.getByRole('menuitem', { name: 'Block', exact: true }).count() === 1, 'the menu offers Block');
  await shot(a.page, `${name}-1-menu`);
  await a.page.getByRole('menuitem', { name: 'Block', exact: true }).click();

  const dialog = a.page.getByRole('alertdialog');

  check(await dialog.getByText('Block Peer?').count() === 1, 'blocking asks first');
  check(await dialog.getByText('They aren\'t told.').count() === 1, 'the question says they aren\'t told');

  const deleteChat = dialog.getByRole('checkbox', { name: 'Delete chat' });
  const forEveryone = dialog.getByRole('checkbox', { name: 'Delete for everyone' });

  check(
    !await deleteChat.isChecked() && await forEveryone.count() === 0,
    'it offers Delete chat, not ticked, and nothing for everyone yet',
  );
  await deleteChat.check();
  check(
    await forEveryone.count() === 1 && !await forEveryone.isChecked()
    && (await dialog.innerText()).includes('deleted on this device only')
    && await dialog.getByRole('button', { name: 'Block and delete' }).count() === 1,
    'Delete chat ticked: Delete for everyone under it, the chat deleted here only, Block and delete',
  );
  await shot(a.page, `${name}-2-question-delete-here`);
  await forEveryone.check();
  check(
    (await dialog.innerText()).includes('on the other one') && (await dialog.innerText()).includes('about the block'),
    'both ticked: deleted on both devices',
  );
  await shot(a.page, `${name}-2-question-delete-everyone`);
  await deleteChat.uncheck();
  check(
    await forEveryone.count() === 0 && (await dialog.innerText()).includes('The chat stays')
    && await dialog.getByRole('button', { name: 'Block', exact: true }).count() === 1,
    'Delete chat unticked: back to Block only',
  );
  await shot(a.page, `${name}-2-question`);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  check((await state(a.page)).blocked === false, 'Cancel blocks nothing');

  await a.page.getByRole('button', { name: 'Options for Peer' }).click();
  await a.page.getByRole('menuitem', { name: 'Block', exact: true }).click();
  await a.page.getByRole('alertdialog').getByRole('button', { name: 'Block', exact: true }).click();

  const blocked = await state(a.page);

  check(blocked.blocked === true, 'the contact is blocked');
  check(!blocked.session && blocked.status === 'Idle', `the connection is closed (${blocked.status})`);

  // The mailboxes are worked out again right away, which takes a moment.
  const stopped = await waitFor('not listening', 5, async () => !(await state(a.page)).listening);

  check(stopped, 'we no longer listen on their mailboxes');

  if (calls) {
    check(blocked.call === 'Idle', 'the call ended on our side');
    check(
      await waitFor('their call', 20, async () => (await state(b.page)).call === 'Idle'),
      'and on theirs',
    );
  }

  check(
    await waitFor('their side', 20, async () => (await state(b.page)).status !== 'Connected'),
    'to them we are no longer online',
  );

  // What the blocked chat shows.
  check(await a.page.getByText('You blocked this contact.').count() === 1, 'the chat says the contact is blocked');
  check(await a.page.getByRole('textbox').count() === 0, 'nothing can be typed');
  check(await a.page.getByRole('button', { name: 'Audio call' }).isDisabled(), 'calls are off');
  check(await a.page.getByRole('button', { name: 'Peer, blocked' }).count() === 1, 'the list marks the contact');
  check(await a.page.getByTitle('Blocked').count() === 1, 'with the blocked icon');
  await shot(a.page, `${name}-3-blocked`);

  await a.page.getByText('Hello back', { exact: true }).click({ button: 'right' });
  check(await a.page.getByRole('menuitem', { name: 'Delete', exact: true }).count() === 1, 'a message\'s menu opens');
  check(await a.page.getByRole('menuitem', { name: 'Reply' }).count() === 0, 'but offers no Reply');
  await a.page.keyboard.press('Escape');
  await a.page.mouse.click(5, 650);

  // Nothing goes out, nothing comes in.
  await run(a.page, thunk('contact/connectContact', 'connectContact', 'peer'));
  await pause(500);
  check(!(await state(a.page)).session && (await state(a.page)).status === 'Idle', 'we don\'t connect to them');

  await sendText(b.page, 'While blocked');
  await pause(3000);
  check(!(await state(a.page)).texts.includes('While blocked'), 'their text doesn\'t arrive');

  // Kept after a reload.
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();
  await select(a.page);
  await pause(1000);

  const reloaded = await state(a.page);

  check(reloaded.blocked === true, 'still blocked after a reload');
  check(!reloaded.listening && !reloaded.session, 'still not listening or connecting after a reload');
  check(await a.page.getByText('You blocked this contact.').count() === 1, 'the chat still says so');

  await a.page.getByRole('button', { name: 'Options for Peer' }).click();
  check(await a.page.getByRole('menuitem', { name: 'Unblock' }).count() === 1, 'the menu now offers Unblock');
  await shot(a.page, `${name}-4-unblock-menu`);
  await a.page.keyboard.press('Escape');
  await a.page.mouse.click(5, 650);

  // A phone-sized window.
  if (SHOTS) {
    await a.page.setViewportSize({ width: 390, height: 760 });
    await pause(300);
    await shot(a.page, `${name}-5-phone`);
    await a.page.setViewportSize({ width: 1000, height: 700 });
  }

  // Unblocking, from the bar.
  await a.page.getByRole('button', { name: 'Unblock' }).click();
  await pause(500);

  const unblocked = await state(a.page);

  check(unblocked.blocked === false, 'unblocked');
  check(unblocked.listening, 'we listen on their mailboxes again');
  check(unblocked.status !== 'Idle', `and try to connect (${unblocked.status})`);
  check(await a.page.getByPlaceholder(/Type a message|Offline/).count() === 1, 'the composer is back');

  // Connected again (by hand, as there are no real mailboxes here): what they sent meanwhile comes.
  await b.page.reload();
  await b.page.getByRole('button', { name: 'Settings' }).waitFor();
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();
  await connect(a.page, b.page);
  await moveSession(a.page);
  await moveSession(b.page);
  await select(a.page);
  await run(b.page, thunk('chat/sendPending', 'sendPending', 'peer'));
  check(
    await waitFor('resent text', 15, async () => (await state(a.page)).texts.includes('While blocked')),
    'connected again: their waiting text arrives',
  );

  // Block with Delete chat ticked (here only): the chat goes here, theirs stays, and nothing is sent.
  await a.page.getByRole('button', { name: 'Options for Peer' }).click();
  await a.page.getByRole('menuitem', { name: 'Block', exact: true }).click();
  await a.page.getByRole('alertdialog').getByRole('checkbox', { name: 'Delete chat' }).check();
  await a.page.getByRole('alertdialog').getByRole('button', { name: 'Block and delete' }).click();
  await pause(1000);

  const deletedHere = await state(a.page);

  check(deletedHere.blocked === true && deletedHere.texts.length === 0, 'Block and delete: blocked, our chat empty');
  check(
    await a.page.evaluate(async () => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');

      return store.getState().contacts.list.find(c => c.id === 'peer')?.clearChat === undefined;
    }),
    'and nothing waits to be sent to them',
  );
  check((await state(b.page)).texts.length > 0, 'their chat stays');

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
