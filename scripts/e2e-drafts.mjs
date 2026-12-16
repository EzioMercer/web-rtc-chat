// The text being written is kept per chat while another one is open (ui.drafts), never saved. Two contacts with a note
// each, in Chromium and WebKit, then as an iPhone: text typed in one chat waits there while the other is open (by a tap
// on its row and by the store), each chat its own; a reply started, switched to another message and ended keeps the
// text; the reply and the text both back after a chat switch; sending empties the box for good; Send files' caption
// is the same text; Delete chat and Delete contact forget it; a reload starts every box empty. It reaches into the
// app's modules, which only the dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-drafts.mjs [screenshot folder]
import { mkdirSync } from 'node:fs';
import { chromium, devices, webkit } from 'playwright';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2];
const WIDE = { width: 1000, height: 700 };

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

const user = async (type, name, options = { viewport: WIDE }) => {
  const browser = await type.launch();
  const context = await newContext(browser, { locale: 'en-GB', deviceScaleFactor: SHOTS ? 2 : 1, ...options });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));

  return { browser, context, page };
};

// A contact with its own key and one of the app's notes in its chat, so it shows in the chat list; nothing connects.
const addContact = (page, id, name) => page.evaluate(async (contact) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { addNotice } = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set(contact.id, key);
  store.dispatch(contactAdded({
    id: contact.id,
    name: contact.name,
    favourite: false,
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
  store.dispatch(addNotice({ key: contact.id, notice: { key: 'notice.connected' } }));
}, { id, name });

const ui = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { ui: state } = store.getState();

  return { drafts: state.drafts, replying: state.replying, selected: state.selected };
});

const run = (page, source) => page.evaluate(async (code) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const module = await import(code.path);

  return store.dispatch(module[code.name](...code.args));
}, source);

const thunk = (path, name, ...args) => ({ path: `/web-rtc-chat/src/store/thunks/${path}.ts`, name, args });

const select = (page, key) => run(page, thunk('chat/selectConversation', 'selectConversation', key));

const sendText = (page, key, text) => run(page, thunk('chat/sendMessage', 'sendMessage', key, text));

const ourIds = (page, key) => page.evaluate(async (chat) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return (store.getState().chat.conversations[chat] ?? []).filter(m => m.from === 'me').map(m => m.id);
}, key);

const box = page => page.locator('form textarea');

const row = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true });

const openRow = async (page, name) => {
  await row(page, name).click();
  await page.getByRole('heading', { name, exact: true }).first().waitFor({ timeout: 5000 }).catch(() => {});
  await pause(200);
};

const fromMenu = async (page, contact, item) => {
  await page.getByRole('button', { name: `Options for ${contact}` }).click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
};

const browserRun = async (type, label) => {
  section(`${label}: kept per chat`);

  const { browser, page } = await user(type, label);

  await createIdentity(page);
  await addContact(page, 'ann', 'Ann');
  await addContact(page, 'bob', 'Bob');
  await addContact(page, 'cat', 'Cat');
  await openRow(page, 'Ann');
  check(await box(page).inputValue() === '', 'a new chat starts with an empty box');
  await box(page).fill('Hello Ann, how');
  await shot(page, `${label}-1-ann-typed`);
  await openRow(page, 'Bob');
  check(await box(page).inputValue() === '', 'the other chat has its own, empty box');
  await box(page).fill('Bob: see you at 5');
  await openRow(page, 'Ann');
  check(await box(page).inputValue() === 'Hello Ann, how', 'back in the first chat, its text is there');
  await select(page, 'bob');
  await waitFor('Bob\'s box', 5, async () => await box(page).inputValue() === 'Bob: see you at 5');
  check(await box(page).inputValue() === 'Bob: see you at 5', 'opened another way (the store), the text is there too');

  const kept = await ui(page);

  check(
    kept.drafts.ann === 'Hello Ann, how' && kept.drafts.bob === 'Bob: see you at 5' && !('cat' in kept.drafts),
    'the store holds one text per chat, none for an untouched one',
  );
  await box(page).fill('');
  check(!('bob' in (await ui(page)).drafts), 'emptying the box leaves no entry');
  await box(page).fill('Bob: see you at 5');

  section(`${label}: replies`);
  await sendText(page, 'ann', 'First');
  await sendText(page, 'ann', 'Second');
  await openRow(page, 'Ann');
  await box(page).fill('Typed before the reply');

  const [first, second] = await ourIds(page, 'ann');

  await page.evaluate(async (id) => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { replyStarted } = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');

    store.dispatch(replyStarted({ key: 'ann', id }));
  }, first);
  await page.getByRole('button', { name: 'Cancel reply' }).waitFor({ timeout: 5000 }).catch(() => {});
  check(
    await page.getByRole('button', { name: 'Cancel reply' }).count() === 1
    && await box(page).inputValue() === 'Typed before the reply',
    'starting a reply shows its bar and keeps the text',
  );
  await page.evaluate(async (id) => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { replyStarted } = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');

    store.dispatch(replyStarted({ key: 'ann', id }));
  }, second);
  await pause(200);
  check(await box(page).inputValue() === 'Typed before the reply', 'replying to another message keeps it');
  await shot(page, `${label}-2-reply-and-text`);
  await openRow(page, 'Bob');
  await openRow(page, 'Ann');
  check(await box(page).inputValue() === 'Typed before the reply', 'after a chat switch the text is back');

  const cancel = page.getByRole('button', { name: 'Cancel reply' });

  check((await ui(page)).replying.ann?.id === second && await cancel.count() === 1, 'and so is the reply');
  await cancel.click();
  await pause(200);
  check(await box(page).inputValue() === 'Typed before the reply', 'ending the reply keeps the text');

  section(`${label}: sending`);
  await box(page).fill('Sent now');
  await box(page).press('Enter');
  await waitFor('the box to empty', 5, async () => await box(page).inputValue() === '');
  check(!('ann' in (await ui(page)).drafts), 'sending empties the box and its entry');
  await openRow(page, 'Bob');
  await openRow(page, 'Ann');
  check(await box(page).inputValue() === '', 'and it stays empty after a chat switch');

  await box(page).fill('A caption');
  await page.locator('form input[type=file]').setInputFiles({
    name: 'note.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello'),
  });

  const caption = page.getByRole('dialog').locator('textarea');

  await caption.waitFor({ timeout: 5000 }).catch(() => {});
  check(await caption.inputValue() === 'A caption', 'Send files takes the text as the caption');
  await caption.fill('A caption, longer');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await pause(200);
  check(await box(page).inputValue() === 'A caption, longer', 'closing it gives the changed caption back to the box');

  section(`${label}: forgotten`);
  await openRow(page, 'Bob');
  await fromMenu(page, 'Bob', 'Delete chat');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await pause(300);
  check(!('bob' in (await ui(page)).drafts), 'Delete chat forgets its text');
  await select(page, 'bob');
  await pause(300);
  check(await box(page).inputValue() === '', 'opened again, its box is empty');
  await openRow(page, 'Cat');
  await box(page).fill('For Cat');
  await run(page, thunk('contact/deleteContact', 'deleteContact', 'cat'));
  await pause(300);
  check(!('cat' in (await ui(page)).drafts), 'Delete contact forgets its text');

  section(`${label}: reload`);
  await openRow(page, 'Ann');
  check(await box(page).inputValue() === 'A caption, longer', 'Ann\'s text is still there before the reload');
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  await openRow(page, 'Ann');
  check(await box(page).inputValue() === '', 'after a reload the box is empty (never saved)');
  check(Object.keys((await ui(page)).drafts).length === 0, 'and the store holds no texts');

  await browser.close();
};

const phoneRun = async () => {
  section('iPhone');

  const { browser, page } = await user(webkit, 'iphone', devices['iPhone 13']);

  await createIdentity(page);
  await addContact(page, 'ann', 'Ann');
  await addContact(page, 'bob', 'Bob');
  await row(page, 'Ann').tap();
  await box(page).waitFor();
  await box(page).fill('Typed on a phone');
  await shot(page, 'iphone-1-typed');
  await page.getByRole('button', { name: 'Back to contacts' }).tap();
  await row(page, 'Bob').waitFor();
  await shot(page, 'iphone-2-list');
  await row(page, 'Bob').tap();
  await box(page).waitFor();
  check(await box(page).inputValue() === '', 'the other chat\'s box is empty');
  await page.getByRole('button', { name: 'Back to contacts' }).tap();
  await row(page, 'Ann').tap();
  await box(page).waitFor();
  check(await box(page).inputValue() === 'Typed on a phone', 'back in the first chat, the text is there');
  await shot(page, 'iphone-3-back');

  await browser.close();
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await browserRun(chromium, 'chromium');
await browserRun(webkit, 'webkit');
await phoneRun();
finish();
