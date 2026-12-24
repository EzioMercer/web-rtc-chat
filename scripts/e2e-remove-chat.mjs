// The chat list shows chats, not contacts: only those with messages, and the open one. Delete chat (a contact's menu,
// asked first) deletes a chat's messages on this device, so it leaves the list while the contact stays in Contacts.
// First, in one page, what counts as a chat with messages. Then two browsers connected by hand-copied codes (the
// manual connection stands in for a contact, as in e2e-archive): contacts without messages left out, an empty chat
// shown while open; the menu without Clear conversation; Cancel keeps the chat; deleting the open one closes and
// empties it; the contact still in Contacts; their next text brings the chat back with only that text, unread;
// opened from Contacts it shows while open and leaves if nothing is written; our text brings it back; an archived
// one leaves the Archived row; after a reload; with no chats the list says how to write to someone. Chromium with
// Chromium, then Chromium with WebKit.
//   npm run e2e -- remove-chat [--shots=folder]
import { chromium, webkit } from 'playwright';
import { connect } from './lib/connect.mjs';
import { moveSession } from './lib/moveSession.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { dispatch } from './lib/dispatch.mjs';
import { SHOTS } from './lib/shots.mjs';
import { shot } from './lib/shot.mjs';
import { newUser } from './lib/newUser.mjs';
import { addContact } from './lib/addContact.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const WIDE = { width: 1000, height: 700 };

const { check, section } = report;

const user = (type, name) => newUser(type, name, {
  viewport: WIDE,
  locale: 'en-GB',
  deviceScaleFactor: SHOTS ? 2 : 1,
});

const state = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const s = store.getState();
  const contact = s.contacts.list.find(c => c.id === 'peer');

  return {
    contact: Boolean(contact),
    selected: s.ui.selected,
    texts: (s.chat.conversations.peer ?? []).map(m => m.text).filter(Boolean),
  };
});

const select = (page, key) => dispatch(page, 'store/thunks/chat/selectConversation.ts', 'selectConversation', key);

const sendText = (page, text) => dispatch(page, 'store/thunks/chat/sendMessage.ts', 'sendMessage', 'peer', text);

const row = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true });

const removeChat = async (page, contact) => {
  await page.getByRole('button', { name: `Options for ${contact}` }).click();
  await page.getByRole('menuitem', { name: 'Delete chat', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
};

// What counts as a chat with something in it: a marker left by a message we deleted doesn't.
const field = async () => {
  section('Chats with messages');

  const { browser, page } = await user(chromium, 'one');

  const counted = await page.evaluate(async () => {
    const { hasMessages } = await import('/web-rtc-chat/src/store/chat/hasMessages.ts');
    const { MessageKind } = await import('/web-rtc-chat/src/core/chat/types.ts');

    // A chat holding `messages`, `gaps` its gap marks (saved messages not loaded).
    const chat = (messages, gaps) => ({
      conversations: messages ? { x: messages } : {},
      gaps: gaps ? { x: gaps } : {},
    });

    return {
      none: hasMessages(chat(), 'x'),
      empty: hasMessages(chat([]), 'x'),
      marker: hasMessages(chat([{ kind: MessageKind.Deleted }]), 'x'),
      text: hasMessages(chat([{ kind: MessageKind.Deleted }, { kind: MessageKind.Text }]), 'x'),
      unknown: hasMessages(chat([{ kind: 99 }]), 'x'),
      unloaded: hasMessages(chat([{ id: 'm', kind: MessageKind.Deleted }], ['m']), 'x'),
    };
  });

  check(!counted.none && !counted.empty, 'no chat, or an empty one, has nothing to show');
  check(!counted.marker, 'nor one with only a deleted message\'s marker');
  check(counted.text && counted.unknown, 'any other message counts, one this version doesn\'t know too');
  check(counted.unloaded, 'saved messages not loaded count too');

  await browser.close();
};

const flow = async (type, name) => {
  section(`Chromium with ${name}`);

  const a = await user(chromium, 'A');
  const b = await user(type, 'B');

  await connect(a.page, b.page);
  await addContact(a.page, { id: 'alice', name: 'Alice' });
  await addContact(a.page, { id: 'bob', name: 'Bob' });
  await addContact(a.page, { id: 'peer', name: 'Peer' });
  await moveSession(a.page);
  await addContact(b.page, { id: 'peer', name: 'Me' });
  await moveSession(b.page);
  await select(b.page, 'peer');

  // Only chats with messages, and the open one.
  check(
    await row(a.page, 'Alice').count() === 0 && await row(a.page, 'Peer').count() === 0,
    'contacts without messages aren\'t in the chat list',
  );
  await select(a.page, 'alice');
  check(await row(a.page, 'Alice').count() === 1, 'an empty chat is there while it is open');
  await select(a.page, 'peer');
  check(await row(a.page, 'Alice').count() === 0, 'and leaves when another one opens');

  await sendText(b.page, 'Before deleting');
  await sendText(a.page, 'Mine too');
  check(
    await waitFor('first text', 10, async () => (await state(a.page)).texts.includes('Before deleting')),
    'connected: a text arrives',
  );
  await select(a.page, 'bob');
  check(await row(a.page, 'Peer').count() === 1, 'a chat with messages stays when another opens');
  await select(a.page, 'peer');

  // The menu, the question, and Cancel.
  await a.page.getByRole('button', { name: 'Options for Peer' }).click();
  check(
    await a.page.getByRole('menuitem', { name: 'Delete chat', exact: true }).count() === 1,
    'the menu offers Delete chat',
  );
  check(
    await a.page.getByRole('menuitem', { name: 'Clear conversation', exact: true }).count() === 0,
    'and no Clear conversation',
  );
  await shot(a.page, `${name}-1-menu`);
  await a.page.getByRole('menuitem', { name: 'Delete chat', exact: true }).click();

  const question = a.page.getByRole('alertdialog', { name: 'Delete the chat with Peer?' });

  check(await question.count() === 1, 'it asks first');
  await shot(a.page, `${name}-2-question`);
  await question.getByRole('button', { name: 'Cancel' }).click();

  const kept = await state(a.page);

  check(kept.texts.length === 2 && kept.selected === 'peer', 'Cancel keeps the chat');

  // Deleted while open.
  await removeChat(a.page, 'Peer');

  const removed = await state(a.page);

  check(removed.contact, 'the contact stays');
  check(removed.texts.length === 0, 'the messages are gone');
  check(removed.selected === null, 'the open chat closes');
  check(await row(a.page, 'Peer').count() === 0, 'the chat leaves the list');
  await shot(a.page, `${name}-3-deleted`);

  await a.page.getByRole('button', { name: 'Contacts', exact: true }).click();
  check(
    await a.page.getByRole('dialog', { name: 'Contacts' }).getByRole('button', { name: 'Peer' }).count() === 1,
    'the contact is still in Contacts',
  );
  await shot(a.page, `${name}-4-contacts`);
  await a.page.keyboard.press('Escape');

  // Their next text brings it back.
  await select(a.page, 'bob');
  await sendText(b.page, 'Hello again');
  check(
    await waitFor('back by their text', 10, async () => await row(a.page, 'Peer, 1 unread').count() === 1),
    'their text brings the chat back, counted as unread',
  );
  check((await state(a.page)).texts.join() === 'Hello again', 'with only the new text in it');
  await shot(a.page, `${name}-5-back-by-text`);

  // Deleted again, while another chat is open; opened from Contacts.
  await removeChat(a.page, 'Peer');
  check((await state(a.page)).selected === 'bob', 'deleting another chat leaves the open one open');
  check(await row(a.page, 'Peer').count() === 0, 'the chat leaves the list again');
  await a.page.getByRole('button', { name: 'Contacts', exact: true }).click();
  await a.page.getByRole('dialog', { name: 'Contacts' }).getByRole('button', { name: 'Peer' }).click();
  check((await state(a.page)).selected === 'peer', 'a tap in Contacts opens the empty chat');
  check(await row(a.page, 'Peer').count() === 1, 'which is in the list while open');
  await shot(a.page, `${name}-6-from-contacts`);
  await select(a.page, 'bob');
  check(await row(a.page, 'Peer').count() === 0, 'left without writing, it leaves the list');

  // Written to from Contacts: back for good.
  await select(a.page, 'peer');
  await sendText(a.page, 'Written from Contacts');
  check(
    await waitFor('text after', 10, async () => (await state(b.page)).texts.includes('Written from Contacts')),
    'a text can be sent at once',
  );
  await select(a.page, 'bob');
  check(await row(a.page, 'Peer').count() === 1, 'our text brings the chat back');
  await shot(a.page, `${name}-7-back-by-ours`);

  // An archived chat deleted: the Archived row goes with it.
  await a.page.getByRole('button', { name: 'Options for Peer' }).click();
  await a.page.getByRole('menuitem', { name: 'Archive', exact: true }).click();
  check(await row(a.page, 'Archived').count() === 1, 'archived: the Archived row shows');
  await row(a.page, 'Archived').click();
  await removeChat(a.page, 'Peer');
  check(
    await waitFor('archive closed', 5, async () => await row(a.page, 'Archived').count() === 0),
    'its chat deleted, the Archived row goes',
  );

  // After a reload, with no chat open.
  await select(a.page, null);
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Settings' }).waitFor();

  const reloaded = await state(a.page);

  check(reloaded.contact && reloaded.texts.length === 0, 'after a reload: still a contact, still empty');
  check(await row(a.page, 'Peer').count() === 0, 'and not in the list');
  check(
    await a.page.getByText('No chats. To write to someone, open Contacts at the top.').isVisible(),
    'with no chats, the list says how to write to someone',
  );
  await shot(a.page, `${name}-8-none`);

  await a.browser.close();
  await b.browser.close();
};

await runParts({
  'field': field,
  'flow chromium': () => flow(chromium, 'chromium'),
  'flow webkit': () => flow(webkit, 'webkit'),
});
