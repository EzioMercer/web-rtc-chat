// Editing our texts and captions: two browsers connected by hand-copied codes (the manual connection stands in for a
// contact, as in e2e-reply, so the chat is saved). Edit in our message's menu only (never theirs); the box takes its
// words with the bar, ✓ instead of Send, no attach or record; what was written before comes back after ✓, X, Escape,
// a reply started, or the message deleted; a reply ends the edit and an edit ends the reply. The new words and
// "edited" on both sides; a reply to some of its words moving with them (its words lit up by a tap), or keeping them
// without a place once they changed; a reply to the whole message saying "earlier version"; nothing for words that
// didn't change; edits lost on the way sent again in order and confirmed (one out of turn neither made nor
// confirmed); one that never left (◷) going as written now, with no mark; one whose message comes later coming with
// it; a caption; kept after a reload. Chromium with
// Chromium, then Chromium with WebKit (Firefox can't connect to another browser in the cloud container). Then the bar
// and bubbles drawn on an iPhone, an Android phone and a computer, with screenshots if a folder is given. It reaches
// into the app's modules, which only the dev server serves:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-edit.mjs [folder]
import { mkdirSync } from 'node:fs';
import { chromium, devices, webkit } from 'playwright';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const KEY = 'manual';
const SHOTS = process.argv[2] ?? null;

const { check, finish, note, problem, section } = report;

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

const shot = async (page, name) => {
  if (SHOTS) {
    await pause(300);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

// `device`: a viewport, or one of Playwright's phones.
const user = async (type, name, device = { width: 1000, height: 800 }) => {
  // Chromium hides its addresses behind names WebKit can't look up.
  const browser = await type.launch(type === chromium
    ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : {});
  const context = await newContext(browser, {
    ...(device.width ? { viewport: device } : device),
    permissions: ['geolocation'],
    geolocation: { latitude: 40.4093, longitude: 49.8671, accuracy: 10 },
  });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.goto(URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();

  return { browser, context, page };
};

const openManual = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Connect manually' }).click();
};

const connect = async (a, b) => {
  const code = page => page.waitForFunction(() => document.querySelectorAll('textarea')[1]?.value.length > 10)
    .then(() => page.locator('textarea').nth(1).inputValue());

  await openManual(a);
  await openManual(b);
  await a.getByRole('button', { name: 'Host' }).click();
  await b.locator('textarea').first().fill(await code(a));
  await b.getByRole('button', { name: 'Join' }).click();
  await a.locator('textarea').first().fill(await code(b));
  await a.getByRole('button', { name: 'Connect', exact: true }).click();
  await a.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
  await b.getByText('Connected. Say hi!').last().waitFor({ timeout: 30000 });
};

// A contact with the manual connection's id, so its chat is saved like a contact's (and it has a name).
const pretendContact = (page, name = 'Peer') => page.evaluate(async (contactName) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set('manual', key);
  store.dispatch(contactAdded({
    id: 'manual',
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
}, name);

const messages = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return store.getState().chat.conversations.manual ?? [];
});

const find = async (page, test) => (await messages(page)).find(test);

const byText = (page, text) => find(page, m => m.text === text);

const byName = (page, name) => find(page, m => m.name === name);

const arrived = (page, test, what) => waitFor(what, 15, async () => Boolean(await find(page, test)));

// File states, as saved (see FileStatus).
const DONE = 1;

const run = (page, source, arg) => page.evaluate(
  async ({ s, a }) => new Function('a', `return (async () => { ${s} })();`)(a),
  { s: source, a: arg },
);

// The manual chat opened as if connected (without a connection it shows its setup instead), to draw it.
const showManual = page => run(page, `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');
  const ui = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');
  store.dispatch(ui.conversationSelected('manual'));
  store.dispatch(manual.connected([]));
`);

const MODULES = `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const ui = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');
`;

const sendText = (page, text) => run(page, `${MODULES}
  const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');
  store.dispatch(sendMessage('manual', a));
`, text);

const sendFiles = (page, names) => run(page, `${MODULES}
  const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
  const files = a.map(n => new File([new Uint8Array(3000).fill(66)], n, { type: 'text/plain' }));
  void store.dispatch(sendFiles('manual', files));
`, names);

const sendCaptioned = (page, name, caption) => run(page, `${MODULES}
  const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
  const file = new File([new Uint8Array(3000).fill(67)], a.name, { type: 'text/plain' });
  void store.dispatch(sendFiles('manual', [file], { caption: a.caption }));
`, { name, caption });

const dispatchChat = (page, name, payload) => run(page, `${MODULES}
  store.dispatch(chat[a.name](a.payload));
`, { name, payload });

const sendPendingIn = page => run(page, `${MODULES}
  const { sendPending } = await import('/web-rtc-chat/src/store/thunks/chat/sendPending.ts');
  store.dispatch(sendPending('manual'));
`);

const bubble = (page, id) => page.locator(`[data-id="${id}"]`);

// Selects `words` in a message's text or caption, as a finger or the mouse would.
const selectWords = (page, id, words) => bubble(page, id).locator('[data-text]').evaluate((text, chosen) => {
  const node = text.firstChild;
  const start = node.data.indexOf(chosen);
  const range = document.createRange();

  range.setStart(node, start);
  range.setEnd(node, start + chosen.length);
  document.getSelection().removeAllRanges();
  document.getSelection().addRange(range);
}, words);

const selectionButton = page => page.getByRole('button', { name: 'Reply to selected words' });

// The words lit up in a message, or null.
const litWords = async (page, id) => {
  const mark = bubble(page, id).locator('mark');

  return await mark.count() ? mark.innerText() : null;
};

const field = page => page.locator('form textarea');

const replyBar = page => page.getByRole('button', { name: 'Cancel reply' });

// The items of a message's menu (then closed again).
const menuItems = async (page, id) => {
  await bubble(page, id).click({ button: 'right' });

  const items = await page.getByRole('menuitem').allInnerTexts();

  await page.keyboard.press('Escape');

  return items;
};

const fromMenu = async (page, id, item) => {
  await bubble(page, id).click({ button: 'right' });
  await page.getByRole('menuitem', { name: item, exact: true }).click();
};

const typeAndSend = async (page, text) => {
  await field(page).fill(text);
  await field(page).press('Enter');
};

// The quote at the top of a bubble (a button of the bubble's own, unlike the reply button beside it).
const quote = (page, id) => bubble(page, id).locator(':scope > [class*="bubble"] > button');

// The quote's who and what, or null.
const quoteOf = async (page, id) => {
  const element = quote(page, id);

  return await element.count() ? (await element.innerText()).replace(/\s+/g, ' ').trim() : null;
};

const deleteForMe = async (page, id) => {
  await fromMenu(page, id, 'Delete');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
};

const PARK = 'Meet at 5 near the park';

const editBar = page => page.getByRole('button', { name: 'Cancel editing' });

const saveButton = page => page.getByRole('button', { name: 'Save changes' });

// The bubble's corner: its time, "edited" and when, and our delivery mark.
const metaOf = async (page, id) => (await bubble(page, id).locator('[class*="corner"]').first().innerText())
  .replace(/\s+/g, ' ').trim();

const byId = (page, id) => find(page, m => m.id === id);

// Sending from A stops reaching B (the open channel takes it and drops it), and comes back.
const mute = page => page.evaluate(async () => {
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const { channel } = sessions.get('manual');

  window.realSend = channel.send.bind(channel);
  channel.send = () => undefined;
});

const unmute = page => page.evaluate(async () => {
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');

  sessions.get('manual').channel.send = window.realSend;
});

const waiting = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return store.getState().chat.waiting.manual ?? [];
});

const editing = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');

  return store.getState().ui.editing.manual ?? null;
});

// Edits a message through the menu, the box and ✓ (or Enter).
const editTo = async (page, id, text, enter = false) => {
  await fromMenu(page, id, 'Edit');
  await field(page).fill(text);

  if (enter) {
    await field(page).press('Enter');
  } else {
    await saveButton(page).click();
  }
};

const pair = async (typeB, nameB) => {
  section(`Chromium and ${nameB}: editing`);

  const a = await user(chromium, 'A');
  const b = await user(typeB, nameB);

  try {
    await connect(a.page, b.page);
    await pretendContact(a.page);
    await pretendContact(b.page);

    await sendText(a.page, PARK);
    check(await arrived(b.page, m => m.text === PARK, 'the text'), 'B gets the text');
    await waitFor('confirmed', 5, async () => !(await byText(a.page, PARK))?.pending);

    const id = (await byText(a.page, PARK)).id;
    const theirs = `p.${id}`;

    // B answers some of its words, and all of it.
    await selectWords(b.page, theirs, 'near the park');
    await selectionButton(b.page).click();
    await typeAndSend(b.page, 'Which park?');
    await fromMenu(b.page, theirs, 'Reply');
    await typeAndSend(b.page, 'OK');
    check(await arrived(a.page, m => m.text === 'OK', 'the replies'), 'A gets both replies');

    const partB = await byText(b.page, 'Which park?');
    const wholeB = await byText(b.page, 'OK');
    const partA = await byText(a.page, 'Which park?');
    const wholeA = await byText(a.page, 'OK');

    check(partA.part?.at === 10 && partB.part?.at === 10, 'the part starts at letter 10 on both sides');

    section(`Chromium and ${nameB}: the menu and the box`);
    check(
      (await menuItems(a.page, id)).join() === 'Reply,Edit,Forward,Copy text,Pin,Select,Delete',
      'ours offers Edit',
    );
    check(!(await menuItems(b.page, theirs)).includes('Edit'), 'theirs doesn\'t');
    check(!(await menuItems(a.page, partA.id)).includes('Edit'), 'nor their reply');

    await field(a.page).fill('half a thought');
    await fromMenu(a.page, id, 'Edit');
    check(await field(a.page).inputValue() === PARK, 'the box takes its words');
    check(await editBar(a.page).isVisible(), 'the bar shows, with X');
    check(
      (await a.page.locator('form').locator('..').innerText()).includes(`Editing\n${PARK}`),
      'Editing, and its words',
    );
    check(await saveButton(a.page).isVisible(), '✓ instead of Send');
    check(await a.page.getByRole('button', { name: 'Attach' }).count() === 0, 'no attach');
    check(await a.page.getByRole('button', { name: /record/i }).count() === 0, 'no record button');
    check(await field(a.page).evaluate(el => el === document.activeElement
      && el.selectionStart === el.value.length), 'the cursor after its words');
    await shot(a.page, `${nameB}-1-editing`);
    await field(a.page).fill('   ');
    check(await saveButton(a.page).isDisabled(), '✓ greyed out without words');
    await field(a.page).press('Escape');
    check(!await editBar(a.page).isVisible(), 'Escape ends it');
    check(await field(a.page).inputValue() === 'half a thought', 'and gives back what was written');
    await fromMenu(a.page, id, 'Edit');
    await editBar(a.page).click();
    check(await field(a.page).inputValue() === 'half a thought', 'X too');
    await fromMenu(a.page, id, 'Edit');
    await saveButton(a.page).click();
    check(await field(a.page).inputValue() === 'half a thought', 'so does ✓');
    await pause(500);
    check((await byId(a.page, id)).edited === undefined, 'with the words unchanged, nothing is edited');

    // Replying and editing exclude each other; neither empties the box.
    await fromMenu(a.page, id, 'Edit');
    await fromMenu(a.page, wholeA.id, 'Reply');
    check(!await editBar(a.page).isVisible() && await replyBar(a.page).isVisible(), 'a reply ends the edit');
    check(await field(a.page).inputValue() === 'half a thought', 'the box has what was written');
    await fromMenu(a.page, id, 'Edit');
    check(await editBar(a.page).isVisible() && !await replyBar(a.page).isVisible(), 'an edit ends the reply');
    await field(a.page).press('Escape');
    check(!await replyBar(a.page).isVisible(), 'which doesn\'t come back');

    section(`Chromium and ${nameB}: the edit`);
    await editTo(a.page, id, 'Meet tomorrow at 5 near the park', true);
    check(await field(a.page).inputValue() === 'half a thought', 'Enter saves; the box gets its text back');
    check(
      await arrived(b.page, m => m.text === 'Meet tomorrow at 5 near the park', 'the edit'),
      'B gets the new words',
    );

    const editedA = await byId(a.page, id);
    const editedB = await byId(b.page, theirs);

    check(editedA.edited === 1 && editedB.edited === 1, 'both count one edit');
    check(await waitFor('confirmed', 5, async () => !(await byId(a.page, id)).edits), 'B confirms it');
    check(!(await waiting(a.page)).includes(id), 'nothing waits after');
    check(/edited/.test(await metaOf(a.page, id)) && /edited/.test(await metaOf(b.page, theirs)), 'both say edited');
    check((await byId(a.page, partA.id)).part?.at === 19, 'A\'s copy of the reply moves to letter 19');
    check((await byId(b.page, partB.id)).part?.at === 19, 'so does B\'s');
    check((await quoteOf(b.page, partB.id)).endsWith('near the park'), 'its quote keeps its words');
    await quote(b.page, partB.id).click();
    await pause(400);
    check(await litWords(b.page, theirs) === 'near the park', 'a tap lights them up where they are now');
    check(/earlier version/.test(await quoteOf(a.page, wholeA.id)), 'a reply to all of it says earlier version (A)');
    check(/earlier version/.test(await quoteOf(b.page, wholeB.id)), 'and on B');
    check(!/earlier version/.test(await quoteOf(b.page, partB.id)), 'not a reply to some words');
    await shot(a.page, `${nameB}-2-edited-ours`);
    await shot(b.page, `${nameB}-3-edited-theirs`);

    // A reply to the new version doesn't say so.
    await fromMenu(b.page, theirs, 'Reply');
    await typeAndSend(b.page, 'Fine');
    check(await arrived(a.page, m => m.text === 'Fine', 'fine'), 'B answers the new version');

    const fineA = await byText(a.page, 'Fine');

    check(fineA.version === 1, 'the reply says which version it answered');
    check(!/earlier version/.test(await quoteOf(a.page, fineA.id)), 'and its quote doesn\'t say earlier version');

    // The words answered change: the reply keeps them, without a place.
    await editTo(a.page, id, 'Meet tomorrow at 5 near the big park');
    check(
      await arrived(b.page, m => m.text === 'Meet tomorrow at 5 near the big park', 'second edit'),
      'B gets the second edit',
    );
    check((await byId(a.page, partA.id)).part?.at === undefined, 'the reply\'s place is gone (A)');
    check((await byId(b.page, partB.id)).part?.text === 'near the park'
      && (await byId(b.page, partB.id)).part?.at === undefined, 'B\'s keeps its words, no place');
    await quote(b.page, partB.id).click();
    await pause(400);
    check(await litWords(b.page, theirs) === null, 'a tap goes to the message, nothing lit up');

    section(`Chromium and ${nameB}: lost on the way`);
    await mute(a.page);
    await editTo(a.page, id, 'Meet on Friday at 5 near the big park');
    await editTo(a.page, id, 'Meet on Friday at 6 near the big park');
    await pause(500);
    check((await byId(a.page, id)).edits?.map(step => step.v).join() === '3,4', 'A keeps both edits to send');
    check((await waiting(a.page)).includes(id), 'the message waits');
    check((await byId(b.page, theirs)).edited === 2, 'B has none of them');
    // Only the second one gets through, in a batch A didn't number: B can't make it without the first.
    await a.page.evaluate(async (messageId) => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const step = store.getState().chat.conversations.manual.find(m => m.id === messageId).edits[1];

      window.realSend(JSON.stringify({
        t: 24,
        n: 1000,
        items: [{ t: 19, id: messageId, v: step.v, changes: step.changes }],
      }));
    }, id);
    await pause(1000);
    check((await byId(b.page, theirs)).edited === 2, 'one out of turn isn\'t made');
    check((await byId(a.page, id)).edits?.map(step => step.v).join() === '3,4', 'A keeps both to send');
    await unmute(a.page);
    await sendPendingIn(a.page);
    check(
      await arrived(b.page, m => m.text === 'Meet on Friday at 6 near the big park' && m.edited === 4, 'resent'),
      'sent again in order: B reaches the last',
    );
    check(await waitFor('confirmed', 5, async () => !(await byId(a.page, id)).edits), 'and confirms it');
    check(!(await waiting(a.page)).includes(id), 'nothing waits after');
    await sendPendingIn(a.page);
    await pause(500);
    check((await byId(b.page, theirs)).edited === 4, 'a copy sent again changes nothing');

    // One that comes later comes as it is now.
    await mute(a.page);
    await sendText(a.page, 'Late words');
    await pause(300);

    const late = (await byText(a.page, 'Late words')).id;

    await editTo(a.page, late, 'Late words, edited');
    await pause(300);
    check((await byId(a.page, late)).edited === 1, 'one that went out (lost) gets a number');
    await unmute(a.page);
    await sendPendingIn(a.page);
    check(await arrived(b.page, m => m.id === `p.${late}`, 'late'), 'it comes');
    check((await byId(b.page, `p.${late}`)).text === 'Late words, edited'
      && (await byId(b.page, `p.${late}`)).edited === 1, 'with its new words and number');
    check(await waitFor('confirmed', 5, async () => !(await byId(a.page, late)).edits
      && !(await byId(a.page, late)).pending), 'both confirmed');

    // One that never left (◷): only its words change.
    await dispatchChat(a.page, 'messageQueued', { key: KEY, id: 'never-left', text: 'Not sent yet' });
    await editTo(a.page, 'never-left', 'Not sent yet, changed');

    const neverLeft = await byId(a.page, 'never-left');

    check(
      neverLeft.text === 'Not sent yet, changed' && neverLeft.edited === undefined && !neverLeft.edits,
      '◷: new words, no number, nothing to send',
    );
    check(!/edited/.test(await metaOf(a.page, 'never-left')), 'and no mark');
    await sendPendingIn(a.page);
    check(await arrived(b.page, m => m.id === 'p.never-left', 'never left'), 'it goes');
    check((await byId(b.page, 'p.never-left')).text === 'Not sent yet, changed'
      && (await byId(b.page, 'p.never-left')).edited === undefined, 'as written now, unmarked');

    section(`Chromium and ${nameB}: captions`);
    await sendCaptioned(a.page, 'plan.txt', 'The plan');
    check(await arrived(b.page, m => m.name === 'plan.txt' && m.status === DONE, 'file'), 'B gets the file');

    const planA = await byName(a.page, 'plan.txt');

    check((await menuItems(a.page, planA.id)).includes('Edit'), 'a captioned file of ours offers Edit');
    await fromMenu(a.page, planA.id, 'Edit');
    check(await field(a.page).inputValue() === 'The plan', 'the box takes its caption');
    await field(a.page).fill('The new plan');
    await saveButton(a.page).click();
    check(
      await arrived(b.page, m => m.name === 'plan.txt' && m.caption === 'The new plan', 'caption'),
      'B gets the new caption',
    );
    check((await byName(b.page, 'plan.txt')).edited === 1, 'counted as an edit');
    await sendFiles(a.page, ['bare.txt']);
    check(await arrived(a.page, m => m.name === 'bare.txt' && m.status === DONE, 'bare'), 'a file without a caption');
    check(!(await menuItems(a.page, (await byName(a.page, 'bare.txt')).id)).includes('Edit'), 'offers no Edit');

    section(`Chromium and ${nameB}: gone while edited`);
    await sendText(a.page, 'To delete');
    await arrived(b.page, m => m.text === 'To delete', 'to delete');

    const doomed = (await byText(a.page, 'To delete')).id;

    await field(a.page).fill('kept text');
    await fromMenu(a.page, doomed, 'Edit');
    await deleteForMe(a.page, doomed);
    await pause(300);
    check(!await editBar(a.page).isVisible() && (await editing(a.page)) === null, 'deleted: the edit ends');
    check(await field(a.page).inputValue() === 'kept text', 'the box gets back what was written');

    section(`Chromium and ${nameB}: after a reload`);
    await pause(2500);
    await a.page.reload();
    await a.page.getByRole('button', { name: 'Settings' }).waitFor();
    await waitFor('history', 10, async () => (await byId(a.page, id)) !== undefined);
    await showManual(a.page);
    await bubble(a.page, id).waitFor();
    check((await byId(a.page, id)).text === 'Meet on Friday at 6 near the big park'
      && (await byId(a.page, id)).edited === 4, 'the words and number are kept');
    check(/edited/.test(await metaOf(a.page, id)), 'and so is the mark');
    check(/earlier version/.test(await quoteOf(a.page, wholeA.id)), 'and earlier version');
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

// The bar and the bubbles on a phone or computer, one browser: our messages confirmed by hand.
const drawn = async (label, engine, device) => {
  section(`Drawn: ${label}`);

  const a = await user(engine, label, device);

  try {
    await pretendContact(a.page);
    await dispatchChat(a.page, 'messageQueued', { key: KEY, id: 'one', text: PARK });
    await dispatchChat(a.page, 'changesDelivered', {
      key: KEY,
      signals: [{ t: 0, id: 'one' }],
    });
    await dispatchChat(a.page, 'peerTextReceived', {
      key: KEY,
      id: 'p.r',
      text: 'Which park?',
      replyTo: 'one',
      part: { text: 'near the park', at: 10 },
    });
    await dispatchChat(a.page, 'peerTextReceived', { key: KEY, id: 'p.ok', text: 'OK', replyTo: 'one' });
    await showManual(a.page);
    await bubble(a.page, 'one').waitFor();

    if (device.isMobile) {
      await bubble(a.page, 'one').tap();
      await a.page.getByRole('menuitem', { name: 'Edit', exact: true }).waitFor();
      // As a person would: a tap right after the menu opened was meant for the message (MENU_SETTLE_MS).
      await pause(500);
      await a.page.getByRole('menuitem', { name: 'Edit', exact: true }).tap();
    } else {
      await fromMenu(a.page, 'one', 'Edit');
    }

    check(await editBar(a.page).isVisible(), 'the bar shows');
    await field(a.page).fill('Meet tomorrow at 5 near the park, by the big fountain on the left side of the gate');

    const wide = await a.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

    check(!wide, 'nothing wider than the screen');
    await shot(a.page, `drawn-${label}-1-editing`);
    await saveButton(a.page).click();
    await waitFor('edited', 5, async () => (await byId(a.page, 'one')).edited === 1);
    check(/edited/.test(await metaOf(a.page, 'one')), 'the bubble says edited');
    check(/earlier version/.test(await quoteOf(a.page, 'p.ok')), 'the reply to all of it says earlier version');
    await bubble(a.page, 'p.ok').scrollIntoViewIfNeeded();
    await shot(a.page, `drawn-${label}-2-edited`);
  } finally {
    await a.browser.close();
  }
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await pair(chromium, 'Chromium');
await pair(webkit, 'WebKit');
await drawn('iphone', webkit, devices['iPhone 13']);
await drawn('android', chromium, devices['Pixel 7']);
await drawn('desktop', chromium, { width: 1280, height: 800 });
finish();
