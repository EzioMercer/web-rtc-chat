// Deleting for everyone: two browsers connected by hand-copied codes (the manual connection stands in for a contact, as
// in e2e-delete, so the chat is saved). A message of ours: Delete for everyone ticked in Delete's question (not on
// theirs, not on one never sent), gone on both sides, its replies normal messages on both, a copy sent again kept out,
// their own messages out of reach, a file's saved content gone on their side, one deleted while the connection was down
// going once it is back (a month later), and the marker kept by Delete chat and across a reload. The whole chat: Delete
// for everyone ticked in Delete chat's question (the contact's menu: Delete chat, Block, Delete contact), both chats
// closed and empty (theirs too, with the reply they were writing), a copy of the request deleting nothing new, a
// request that waited going before what was written after it, a file still coming stopped. Block with Delete chat and
// Delete for everyone ticked: their chat gone, then the connection closes; while the request waits, what they send
// isn't heard. Chromium with Chromium, then Chromium with WebKit (Firefox can't connect to another browser in the cloud
// container). Pass a folder to get screenshots (with a phone).
//   npm run e2e -- delete-everyone [--shots=folder]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, devices, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const KEY = 'manual';
const SHOTS = process.argv[2];

const { check, note, problem, section } = report;

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

const waitFor = async (what, seconds, test) => {
  for (let i = 0; i < seconds * 4; i += 1) {
    if (await test()) {
      return true;
    }

    await new Promise(resolve => setTimeout(resolve, 250));
  }

  problem(`timed out: ${what}`);

  return false;
};

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const user = async (type, name, phone = false) => {
  // Chromium hides its addresses behind names WebKit can't look up.
  const browser = await type.launch(type === chromium
    ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : {});
  const context = await newContext(browser, phone
    ? { ...devices['Pixel 7'] }
    : { viewport: { width: 1000, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();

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

// A contact with the manual connection's id, so its chat is saved like a contact's.
const pretendContact = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set('manual', key);
  store.dispatch(contactAdded({
    id: 'manual',
    name: 'Peer',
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
});

const state = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { getState } = store;

  return {
    messages: getState().chat.conversations.manual ?? [],
    waiting: getState().chat.waiting.manual ?? [],
    contact: getState().contacts.list.find(c => c.id === 'manual'),
    selected: getState().ui.selected,
    replying: getState().ui.replying.manual,
  };
});

const messages = async page => (await state(page)).messages;

const find = async (page, test) => (await messages(page)).find(test);

const contactOf = async page => (await state(page)).contact;

// Kinds, as saved (see MessageKind).
const DELETED = 3;

const sendText = (page, text) => page.evaluate(async (t) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');

  store.dispatch(sendMessage('manual', t));
}, text);

// A text answering message `id`.
const reply = (page, id, text) => page.evaluate(async ({ to, t }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { replyStarted } = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');
  const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');

  store.dispatch(replyStarted({ key: 'manual', id: to }));
  store.dispatch(sendMessage('manual', t));
}, { to: id, t: text });

// `random`: bytes that don't zip, so they travel at full size.
const sendFile = (page, name, size, random = false) => page.evaluate(async ({ n, s, r }) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
  const bytes = new Uint8Array(s);

  if (r) {
    for (let i = 0; i < s; i += 65536) {
      crypto.getRandomValues(bytes.subarray(i, Math.min(s, i + 65536)));
    }
  } else {
    bytes.fill(65);
  }

  const type = r ? 'application/octet-stream' : 'text/plain';

  void store.dispatch(sendFiles('manual', [new File([bytes], n, { type })]));
}, { n: name, s: size, r: random });

// Saved pieces of a file of the chat.
const savedPieces = (page, id) => page.evaluate(async (fileId) => {
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');
  const { kv } = await import('/web-rtc-chat/src/core/storage/kv.ts');
  const blobs = await data.blobs();
  const place = await kv.get('store') ?? 0;
  let count = 0;

  for (const { blob } of (await data.attachments()).filter(a => a.chat === 'manual' && a.message === fileId)) {
    const row = blobs.find(b => b.id === blob);

    count += row ? await fileStore.have({ blob, size: row.size, count: row.count }, place) : 0;
  }

  return count;
}, id);

const inMemory = (page, id) => page.evaluate(async (fileId) => {
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');

  return memoryFiles.has(memoryFileKey('manual', fileId));
}, id);

const transfers = page => page.evaluate(async () => {
  const { fileTransfers } = await import('/web-rtc-chat/src/core/webrtc/fileTransfers.ts');

  return [...fileTransfers.keys()].filter(key => key.startsWith('manual\n')).length;
});

// The saved chat's messages.
const savedRows = page => page.evaluate(async () => {
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

  await historySaver.flush();

  return (await data.messagesAfter('manual', null, 1000)).length;
});

const dispatchIn = (page, module, name, payload) => page.evaluate(async ({ m, n, p }) => {
  const { store: appStore } = await import('/web-rtc-chat/src/store/store.ts');
  const actions = await import(`/web-rtc-chat/src/${m}`);

  return appStore.dispatch(actions[n](p));
}, { m: module, n: name, p: payload });

const control = (page, message) => page.evaluate(async (m) => {
  const { sendKept } = await import('/web-rtc-chat/src/core/webrtc/sendKept.ts');

  return sendKept('manual', m);
}, message);

const ControlType = { Text: 0, Delete: 17, ChatDelete: 18 };

const sessionOpen = page => page.evaluate(async () => {
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');

  return sessions.get('manual')?.channel?.readyState === 'open';
});

// What a connection opening sends, without a new connection (the manual one can't come back): the chat delete first,
// then everything waiting (see sessionOpened).
const asIfOpened = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { sendChatDelete } = await import('/web-rtc-chat/src/store/thunks/chat/sendChatDelete.ts');
  const { sendPending } = await import('/web-rtc-chat/src/store/thunks/chat/sendPending.ts');

  store.dispatch(sendChatDelete('manual'));
  store.dispatch(sendPending('manual'));
});

// Messages the store holds but doesn't send (as if no connection took them).
const queueQuietly = (page, id, text) => dispatchIn(page, 'store/chat/chatSlice.ts', 'messageQueued', {
  key: KEY,
  id,
  text,
});

const textBubble = (page, text) => page.locator('[data-id]').filter({
  has: page.locator('[data-text]', { hasText: new RegExp(`^${text}`) }),
});

const menuItems = async (page, bubble) => {
  await bubble.click({ button: 'right' });

  const items = await page.locator('[role="menu"] > [role="menuitem"]').allInnerTexts();

  await page.keyboard.press('Escape');

  return items;
};

const shot = async (page, name) => {
  if (SHOTS) {
    // Windows fade in.
    await pause(600);
    await page.screenshot({ path: join(SHOTS, `${name}.png`) });
  }
};

const openChat = async (page) => {
  await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    // Not selectConversation: it would try a real connection to the made-up contact, replacing the manual one.
    const { conversationSelected } = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');

    store.dispatch(conversationSelected('manual'));
  });
  await pause(300);
};

// Closes whatever window the manual connection left open.
const closeWindows = async (page) => {
  for (let i = 0; i < 3 && await page.locator('dialog[open]').count(); i += 1) {
    await page.keyboard.press('Escape');
    await pause(200);
  }
};

const run = async (typeB, nameB) => {
  section(`Chromium and ${nameB}`);

  const a = await user(chromium, 'A');
  const b = await user(typeB, nameB);
  const shots = SHOTS && typeB === chromium;

  await connect(a.page, b.page);
  await pretendContact(a.page);
  await pretendContact(b.page);
  await closeWindows(a.page);
  await closeWindows(b.page);

  // One message of ours, answered by them.
  await sendText(a.page, 'hello there');
  await waitFor('B gets it', 10, async () => Boolean(await find(b.page, m => m.text === 'hello there')));

  const hello = await find(a.page, m => m.text === 'hello there');

  await reply(b.page, `p.${hello.id}`, 'their answer');
  await waitFor('A gets the answer', 10, async () => Boolean(await find(a.page, m => m.text === 'their answer')));
  await waitFor('confirmed', 5, async () => !(await find(a.page, m => m.id === hello.id))?.pending);
  check((await find(a.page, m => m.text === 'their answer'))?.replyTo === hello.id, 'their answer is a reply on A');
  await openChat(a.page);
  await openChat(b.page);

  check(
    (await menuItems(a.page, textBubble(a.page, 'hello there'))).join()
    === 'Reply,Edit,Forward,Copy text,Pin,Select,Delete',
    'our text\'s menu: one Delete',
  );

  // Theirs: the question has no Delete for everyone.
  await textBubble(b.page, 'hello there').click({ button: 'right' });
  await b.page.getByRole('menuitem', { name: 'Delete', exact: true }).click();
  check(
    await b.page.getByRole('alertdialog').getByRole('checkbox').count() === 0,
    'their text\'s question has no Delete for everyone',
  );
  await b.page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();

  await queueQuietly(a.page, 'never1', 'not gone anywhere');
  check(
    (await menuItems(a.page, textBubble(a.page, 'not gone anywhere'))).join()
    === 'Reply,Edit,Forward,Copy text,Select,Don\'t send',
    'ours never sent offers only Don\'t send',
  );
  await a.page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { deleteMessage } = await import('/web-rtc-chat/src/store/thunks/chat/deleteMessage.ts');

    await store.dispatch(deleteMessage('manual', 'never1'));
  });

  // Delete for everyone, ticked in Delete's question.
  await textBubble(a.page, 'hello there').click({ button: 'right' });

  if (shots) {
    await shot(a.page, '1-message-menu');
  }

  await a.page.getByRole('menuitem', { name: 'Delete', exact: true }).click();

  const dialog = a.page.getByRole('alertdialog');
  const box = dialog.getByRole('checkbox', { name: 'Delete for everyone' });

  check(
    (await dialog.innerText()).includes('It is deleted only on this device.') && !await box.isChecked(),
    'the question offers Delete for everyone, not ticked',
  );
  await box.check();

  const question = await dialog.innerText();

  check(
    question.includes('Delete message?')
    && question.includes('It is deleted on the other device too, but a copy may have been kept there.')
    && !question.includes('Peer'),
    'ticked, it says so, without a name',
  );

  if (shots) {
    await shot(a.page, '2-delete-for-everyone');
  }

  await dialog.getByRole('button', { name: 'Delete' }).click();
  check(await textBubble(a.page, 'hello there').count() === 0, 'gone from our screen');
  check(
    await waitFor('B deletes it', 10, async () => await textBubble(b.page, 'hello there').count() === 0),
    'gone from their screen',
  );
  check(
    (await find(b.page, m => m.id === `p.${hello.id}`))?.kind === DELETED,
    'their side keeps a marker, so a late copy stays out',
  );
  check(
    (await find(b.page, m => m.text === 'their answer'))?.replyTo === undefined,
    'their reply is a normal one there',
  );
  check((await find(a.page, m => m.text === 'their answer'))?.replyTo === undefined, 'and here');
  check(
    await waitFor('confirmed', 10, async () => !(await find(a.page, m => m.id === hello.id))),
    'our marker goes once they confirm it',
  );
  check(!(await state(a.page)).waiting.includes(hello.id), 'nothing of it waits');

  await control(a.page, { t: ControlType.Text, text: 'hello there', id: hello.id });
  await pause(1000);
  check(await textBubble(b.page, 'hello there').count() === 0, 'a copy sent again doesn\'t come back');

  // A Delete naming one of their own messages can't touch it: ids are kept apart.
  const answer = await find(b.page, m => m.text === 'their answer');

  await control(a.page, { t: ControlType.Delete, id: answer.id });
  await pause(1000);
  check(Boolean(await find(b.page, m => m.text === 'their answer')), 'their own message can\'t be deleted by us');

  // A file: its saved content goes on their side too.
  await sendFile(a.page, 'notes.txt', 3000);
  await waitFor('B gets the file', 15, async () => (await find(b.page, m => m.name === 'notes.txt'))?.status === 1);

  const notes = await find(b.page, m => m.name === 'notes.txt');

  await waitFor('saved on B', 10, async () => await savedPieces(b.page, notes.id) > 0);
  check(await savedPieces(b.page, notes.id) > 0, 'the file is saved on their side');
  await a.page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { deleteMessage } = await import('/web-rtc-chat/src/store/thunks/chat/deleteMessage.ts');
    const file = store.getState().chat.conversations.manual.find(m => m.name === 'notes.txt');

    await store.dispatch(deleteMessage('manual', file.id, true));
  });
  check(
    await waitFor('B deletes the file', 10, async () => (await find(b.page, m => m.id === notes.id))?.kind === DELETED),
    'the file goes on their side',
  );
  check(
    await waitFor('its content goes', 10, async () => await savedPieces(b.page, notes.id) === 0),
    'and its saved content',
  );
  check(!await inMemory(b.page, notes.id), 'and what was in memory');

  // Deleted while no connection took it: it waits, also across a reload, and goes when a connection opens.
  await sendText(a.page, 'said too soon');
  await waitFor('B gets it', 10, async () => Boolean(await find(b.page, m => m.text === 'said too soon')));

  const soon = await find(a.page, m => m.text === 'said too soon');

  await waitFor('confirmed', 5, async () => !(await find(a.page, m => m.id === soon.id))?.pending);
  await dispatchIn(a.page, 'store/chat/chatSlice.ts', 'messageDeleted', { key: KEY, id: soon.id, everyone: true });
  check((await find(a.page, m => m.id === soon.id))?.tell === true, 'it waits as a marker');
  check((await state(a.page)).waiting.includes(soon.id), 'on the waiting list');
  check(Boolean(await find(b.page, m => m.text === 'said too soon')), 'they still have it');
  await dispatchIn(a.page, 'store/chat/chatSlice.ts', 'messagesExpired', Date.now() + 30 * 24 * 60 * 60_000);
  check((await find(a.page, m => m.id === soon.id))?.tell === true, 'a month later it still waits');
  await asIfOpened(a.page);
  check(
    await waitFor('B deletes it', 10, async () => await textBubble(b.page, 'said too soon').count() === 0),
    'once the connection is there, it goes on their side',
  );
  check(
    await waitFor('confirmed', 10, async () => !(await find(a.page, m => m.id === soon.id))),
    'and our marker goes',
  );

  // The whole chat: from the contact's menu.
  await sendText(a.page, 'one more');
  await sendFile(b.page, 'theirs.txt', 2000);
  await waitFor('both', 15, async () => Boolean(await find(a.page, m => m.name === 'theirs.txt'))
    && Boolean(await find(b.page, m => m.text === 'one more')));
  await openChat(a.page);
  await openChat(b.page);
  await b.page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { replyStarted } = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');
    const id = store.getState().chat.conversations.manual.find(m => m.text === 'one more').id;

    store.dispatch(replyStarted({ key: 'manual', id }));
  });
  await a.page.getByRole('button', { name: 'Options for Peer' }).click();

  const items = await a.page.locator('[role="menu"] > [role="menuitem"]').allInnerTexts();

  check(
    items.join().includes('Delete chat,Block,Delete contact') && !items.join().includes('for everyone'),
    `the contact's menu: Delete chat, Block, Delete contact, nothing for everyone (${items})`,
  );

  if (shots) {
    await shot(a.page, '3-contact-menu');
  }

  await a.page.getByRole('menuitem', { name: 'Delete chat', exact: true }).click();

  const chatBox = a.page.getByRole('alertdialog').getByRole('checkbox', { name: 'Delete for everyone' });

  check(
    (await a.page.getByRole('alertdialog').innerText()).includes('on this device only') && !await chatBox.isChecked(),
    'Delete chat\'s question offers Delete for everyone, not ticked',
  );
  await chatBox.check();

  const chatQuestion = await a.page.getByRole('alertdialog').innerText();

  check(
    chatQuestion.includes('Delete the chat with Peer?') && chatQuestion.includes('yours and theirs')
    && chatQuestion.includes('a copy may have been kept there'),
    'ticked, it says so',
  );

  if (shots) {
    await shot(a.page, '4-delete-chat-for-everyone');
  }

  await a.page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();

  const afterA = await state(a.page);

  check(afterA.messages.length === 0 && afterA.selected === null, 'our chat is empty and closed at once');
  check(
    await waitFor('B clears', 10, async () => (await messages(b.page)).length === 0),
    'theirs is emptied too, ours and theirs',
  );

  const afterB = await state(b.page);

  check(afterB.selected === null, 'their open chat closes');
  check(afterB.replying === undefined, 'and the reply they were writing goes');
  check(afterB.contact?.clearedBy !== undefined, 'they remember the request');
  check(
    await waitFor('confirmed', 10, async () => (await contactOf(a.page))?.clearChat === undefined),
    'they confirm it',
  );
  check(await savedRows(b.page) === 0, 'nothing of it is saved on their side');
  check(await sessionOpen(a.page), 'the connection stays');

  // A copy of the request sent again (its confirmation lost) deletes nothing new.
  await sendText(a.page, 'a new start');
  await waitFor('B gets it', 10, async () => Boolean(await find(b.page, m => m.text === 'a new start')));
  await control(a.page, { t: ControlType.ChatDelete, id: afterB.contact.clearedBy });
  await pause(1000);
  check(Boolean(await find(b.page, m => m.text === 'a new start')), 'a copy of the request deletes nothing new');

  // One that waited (no connection took it) goes before what was written after it.
  await a.page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { chatClearAsked } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
    const { removeChat } = await import('/web-rtc-chat/src/store/thunks/chat/removeChat.ts');

    store.dispatch(removeChat('manual'));
    store.dispatch(chatClearAsked({ id: 'manual', request: 'waited1' }));
  });
  await queueQuietly(a.page, 'after1', 'written after');
  check((await contactOf(a.page))?.clearChat === 'waited1', 'the request waits with the contact');
  await asIfOpened(a.page);
  check(
    await waitFor('B gets the new text', 10, async () => Boolean(await find(b.page, m => m.text === 'written after'))),
    'what was written after it arrives',
  );
  check(
    (await messages(b.page)).map(m => m.text).join() === 'written after',
    'and only that: the chat was deleted before it came',
  );
  check(
    await waitFor('confirmed', 10, async () => (await contactOf(a.page))?.clearChat === undefined),
    'the waiting request is confirmed',
  );

  // A file still coming stops when the chat goes.
  await sendFile(a.page, 'big.bin', 40_000_000, true);
  await waitFor('B receives', 20, async () => await transfers(b.page) > 0);
  check(await transfers(b.page) > 0, 'a big file is coming');
  await b.page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { removeChat } = await import('/web-rtc-chat/src/store/thunks/chat/removeChat.ts');

    store.dispatch(removeChat('manual'));
  });
  check(await transfers(b.page) === 0, 'Delete chat stops it');
  await pause(2000);
  check(!(await find(b.page, m => m.name === 'big.bin')), 'and it doesn\'t come back');

  // Block and delete chat for everyone: it goes on their side, then the connection closes.
  await sendText(b.page, 'last words');
  await waitFor('A gets it', 10, async () => Boolean(await find(a.page, m => m.text === 'last words')));
  await openChat(a.page);
  await a.page.getByRole('button', { name: 'Options for Peer' }).click();
  await a.page.getByRole('menuitem', { name: 'Block', exact: true }).click();

  const blockBox = a.page.getByRole('alertdialog').getByRole('checkbox', { name: 'Delete for everyone' });

  check(
    (await a.page.getByRole('alertdialog').innerText()).includes('The chat stays') && await blockBox.count() === 0,
    'Block\'s question offers Delete chat, not ticked',
  );
  await a.page.getByRole('alertdialog').getByRole('checkbox', { name: 'Delete chat' }).check();
  await blockBox.check();

  const blockQuestion = await a.page.getByRole('alertdialog').innerText();

  check(
    blockQuestion.includes('Block Peer?') && blockQuestion.includes('aren\'t told about the block'),
    'ticked, it says so',
  );

  if (shots) {
    await shot(a.page, '5-block-and-delete');
  }

  await a.page.getByRole('alertdialog').getByRole('button', { name: 'Block and delete' }).click();
  check((await contactOf(a.page))?.blocked === true, 'blocked at once');
  // (The manual connection, standing in for a contact, then notes that it closed: a contact's chat doesn't.)
  check(
    await waitFor('B clears', 10, async () => (await messages(b.page)).every(m => m.from === 'system')),
    'their chat is deleted',
  );
  check(
    await waitFor('closed', 10, async () => !await sessionOpen(a.page)),
    'then the connection closes',
  );
  check((await contactOf(a.page))?.clearChat === undefined, 'nothing is left to tell them');
  await a.page.getByRole('button', { name: 'Options for Peer' }).count()
    .then(async (count) => {
      if (count) {
        await a.page.getByRole('button', { name: 'Options for Peer' }).click();

        const blockedItems = await a.page.locator('[role="menu"] > [role="menuitem"]').allInnerTexts();

        check(
          !blockedItems.some(item => item.includes('for everyone')),
          'a blocked contact\'s menu offers nothing that tells them',
        );
        await a.page.keyboard.press('Escape');
      }
    });

  // A delete for everyone not confirmed yet is saved: after a reload it still waits.
  await queueQuietly(a.page, 'kept1', 'kept for later');
  await dispatchIn(a.page, 'store/chat/chatSlice.ts', 'changesDelivered', {
    key: KEY,
    signals: [{ t: ControlType.Text, id: 'kept1' }],
  });
  await dispatchIn(a.page, 'store/chat/chatSlice.ts', 'messageDeleted', { key: KEY, id: 'kept1', everyone: true });
  await queueQuietly(a.page, 'gone1', 'deleted with the chat');
  // Delete chat (here only) keeps it: it still has to go.
  await a.page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { removeChat } = await import('/web-rtc-chat/src/store/thunks/chat/removeChat.ts');
    const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');

    store.dispatch(removeChat('manual'));
    await new Promise(resolve => setTimeout(resolve, 1000));
    await historySaver.flush();
  });
  check(
    (await messages(a.page)).map(m => m.id).join() === 'kept1',
    'Delete chat keeps only a delete for everyone still to send',
  );
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();
  check((await find(a.page, m => m.id === 'kept1'))?.tell === true, 'after a reload the marker is still there');
  check((await state(a.page)).waiting.includes('kept1'), 'and still waits to be sent');

  await a.browser.close();
  await b.browser.close();
};

// While the request waits, a blocked contact's connection carries it alone: what they send isn't heard.
const blockedGate = async () => {
  section('Blocked, the request still waiting');

  const a = await user(chromium, 'A');
  const b = await user(chromium, 'B');

  await connect(a.page, b.page);
  await pretendContact(a.page);
  await pretendContact(b.page);
  await sendText(b.page, 'before');
  await waitFor('A gets it', 10, async () => Boolean(await find(a.page, m => m.text === 'before')));
  await a.page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { blockedSet, chatClearAsked } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
    const { removeChat } = await import('/web-rtc-chat/src/store/thunks/chat/removeChat.ts');

    store.dispatch(removeChat('manual'));
    store.dispatch(chatClearAsked({ id: 'manual', request: 'gate1' }));
    store.dispatch(blockedSet({ id: 'manual', blocked: true }));
  });
  await sendText(b.page, 'not heard');
  await pause(1500);
  check(!(await find(a.page, m => m.text === 'not heard')), 'their text isn\'t heard');
  check(await sessionOpen(a.page), 'the connection waits for the request to go');
  await asIfOpened(a.page);
  check(
    await waitFor('B clears', 10, async () => !(await find(b.page, m => m.text === 'before'))),
    'the request goes, and their chat is deleted',
  );
  check(await waitFor('closed', 10, async () => !await sessionOpen(a.page)), 'then the connection closes');
  check((await contactOf(a.page))?.clearChat === undefined, 'and nothing is left waiting');

  await a.browser.close();
  await b.browser.close();
};

// The windows on a phone.
const phone = async () => {
  if (!SHOTS) {
    return;
  }

  section('On a phone');

  const a = await user(chromium, 'A', true);
  const b = await user(chromium, 'B');

  await connect(a.page, b.page);
  await pretendContact(a.page);
  await pretendContact(b.page);
  await closeWindows(a.page);
  await sendText(a.page, 'see you');
  await waitFor('B gets it', 10, async () => Boolean(await find(b.page, m => m.text === 'see you')));
  await openChat(a.page);
  await textBubble(a.page, 'see you').tap();
  await a.page.getByRole('menuitem', { name: 'Delete', exact: true }).waitFor();
  await shot(a.page, '6-phone-message-menu');
  await a.page.getByRole('menuitem', { name: 'Delete', exact: true }).tap();
  await a.page.getByRole('alertdialog').getByRole('checkbox').tap();
  await shot(a.page, '7-phone-delete-for-everyone');

  await a.browser.close();
  await b.browser.close();
};

await runParts({
  'pair chromium': () => run(chromium, 'Chromium'),
  'pair webkit': () => run(webkit, 'WebKit'),
  'blocked': blockedGate,
  'phone': phone,
});
