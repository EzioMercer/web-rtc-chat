// Changes of the chat, sent in numbered batches with one confirmation each (see BatchSignal): two browsers connected by
// hand-copied codes (the manual connection stands in for a contact, so the chat is saved). A text goes at once, alone,
// and is confirmed once, only when it is saved on the other side: not while the save goes on, nor when it fails (then
// it goes again and shows once). Everything they haven't confirmed goes in one batch, in order, with one answer; so do
// several messages deleted together. Chromium with Chromium, then with WebKit (Firefox can't connect to another
// browser in the cloud container).
//   npm run e2e -- batches
import { chromium, webkit } from 'playwright';
import { pause } from './lib/pause.mjs';
import { connect } from './lib/connect.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { dispatch } from './lib/dispatch.mjs';
import { newUser } from './lib/newUser.mjs';
import { addContact } from './lib/addContact.mjs';
import { showConnected } from './lib/showConnected.mjs';
import { sendText } from './lib/sendText.mjs';
import { messages } from './lib/messages.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const KEY = 'manual';

const { check, section } = report;

const user = (type, name) => newUser(type, name, { viewport: { width: 1000, height: 800 }, locale: 'en-US' });

// A contact with the manual connection's id, so its chat is saved and listed like a contact's.
const pretendContact = async (page) => {
  await addContact(page, { id: 'manual', name: 'Peer' });
  await showConnected(page, 'manual');
};

const select = (page, key) => dispatch(page, 'store/thunks/chat/selectConversation.ts', 'selectConversation', key);

const byText = async (page, text) => (await messages(page)).find(m => m.text === text);

// The batches and confirmations this page sends from now on, and, with each confirmation, which of its messages were
// saved by then. `lose`: they don't go, as when a connection breaks.
const watch = (page, lose = false) => page.evaluate(async (losing) => {
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
  const { channel } = sessions.get('manual');

  window.realSend ??= channel.send.bind(channel);
  window.sentNow = [];
  channel.send = (text) => {
    const message = JSON.parse(text);

    if (message.t === 1) {
      // Asked for before the confirmation leaves, so it finds only what was written before it.
      window.savedThen = data.messagesAfter('manual', null, 1000).then(rows => rows.map(row => row.id));
    }

    if (message.t === 24 || message.t === 1) {
      window.sentNow.push(message);
    }

    if (!losing) {
      window.realSend(text);
    }
  };
}, lose);

const sent = page => page.evaluate(() => window.sentNow);

// How the next saves of messages on this page end: held until released, failing, or as usual.
const saves = (page, how) => page.evaluate(async (h) => {
  const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');

  window.realWrite ??= data.write;
  window.release?.();
  window.release = undefined;

  if (h === 'held') {
    const gate = new Promise((resolve) => {
      window.release = resolve;
    });

    data.write = changes => gate.then(() => window.realWrite(changes));
  } else if (h === 'failing') {
    data.write = () => Promise.reject(new Error('No room'));
  } else {
    data.write = window.realWrite;
  }
}, how);

const sendPending = page => dispatch(page, 'store/thunks/chat/sendPending.ts', 'sendPending', KEY);

const pending = async (page, text) => (await byText(page, text))?.pending === true;

const arrived = (page, text) => waitFor(`"${text}" arrives`, 10, async () => Boolean(await byText(page, text)));

const confirmed = (page, text) => waitFor(`"${text}" confirmed`, 10, async () => !(await pending(page, text)));

// ControlType's numbers, as sent.
const [TEXT, ACK, DELETE, EDIT, REACT, BATCH] = [0, 1, 17, 19, 22, 24];

const pair = async (typeB, nameB) => {
  section(`Chromium with ${nameB}`);

  const a = await user(chromium, 'A');
  const b = await user(typeB, 'B');

  try {
    await connect(a.page, b.page);
    await pretendContact(a.page);
    await pretendContact(b.page);
    await select(a.page, KEY);
    await select(b.page, null);
    await watch(a.page);
    await watch(b.page);

    // One text: a batch of its own, confirmed once, saved by then.
    await sendText(a.page, 'one');
    check(await arrived(b.page, 'one') && await confirmed(a.page, 'one'), 'a text arrives and is confirmed');

    const [batch, ...more] = await sent(a.page);

    check(batch.t === BATCH && batch.items.length === 1 && !more.length, 'in one signal of its own');

    const answers = await sent(b.page);

    check(answers.length === 1 && answers[0].t === ACK && answers[0].n === batch.n, 'answered once, with its number');
    check((await b.page.evaluate(() => window.savedThen)).includes(`p.${batch.items[0].id}`), 'and saved by then');

    // While the save goes on, it isn't confirmed.
    await saves(b.page, 'held');
    await sendText(a.page, 'two');
    await arrived(b.page, 'two');
    await pause(1000);
    check(await pending(a.page, 'two'), 'not confirmed while it is being saved');
    await saves(b.page, 'usual');
    check(await confirmed(a.page, 'two'), 'confirmed once it is');

    // A failed save: never confirmed, and it goes again.
    await saves(b.page, 'failing');
    await sendText(a.page, 'three');
    await arrived(b.page, 'three');
    await pause(1000);
    check(await pending(a.page, 'three'), 'not confirmed when it couldn\'t be saved');
    await saves(b.page, 'usual');
    await sendPending(a.page);
    check(await confirmed(a.page, 'three'), 'sent again, saved and confirmed');
    check((await messages(b.page)).filter(m => m.text === 'three').length === 1, 'and there once');

    // Lost on the way: all of it goes in one batch, in order, with one answer.
    await sendText(b.page, 'theirs');
    await arrived(a.page, 'theirs');
    await confirmed(b.page, 'theirs');

    const [one, two, theirs] = await Promise.all(['one', 'two', 'theirs'].map(text => byText(a.page, text)));

    await watch(a.page, true);
    await sendText(a.page, 'four');
    await sendText(a.page, 'five');
    await dispatch(a.page, 'store/thunks/chat/editMessage.ts', 'editMessage', KEY, one.id, 'one, edited');
    await dispatch(a.page, 'store/thunks/reaction/reactToMessage.ts', 'reactToMessage', KEY, theirs.id, '👍');
    await dispatch(a.page, 'store/thunks/chat/deleteMessage.ts', 'deleteMessage', KEY, two.id, true);
    await pause(500);
    check((await sent(a.page)).length === 5, 'five changes, each lost');
    await watch(a.page);
    await watch(b.page);
    await sendPending(a.page);
    check(await arrived(b.page, 'five') && await confirmed(a.page, 'five'), 'they go when it opens again');

    const again = await sent(a.page);
    const kinds = again[0].items.map(item => item.t);

    const expected = [TEXT, TEXT, DELETE, EDIT, REACT].join();

    check(
      again.length === 1 && [...kinds].sort((x, y) => x - y).join() === expected,
      `all in one batch (${kinds})`,
    );
    check(again[0].items.filter(item => item.t === TEXT).map(item => item.text).join() === 'four,five', 'in order');
    check((await sent(b.page)).length === 1, 'with one answer');
    check(Boolean(await byText(b.page, 'one, edited')) && !(await byText(b.page, 'two')), 'the edit and delete made');
    check((await byText(b.page, 'theirs')).reactions?.theirs === '👍', 'and the reaction');

    const waiting = await a.page.evaluate(async () => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');

      return store.getState().chat.waiting.manual ?? [];
    });

    check(!waiting.length, 'nothing is left waiting');

    // Several deleted together: one batch too.
    const [four, five] = await Promise.all(['four', 'five'].map(text => byText(a.page, text)));

    await watch(a.page);
    await dispatch(
      a.page,
      'store/thunks/chat/deleteMessages.ts',
      'deleteMessages',
      KEY,
      [four, five].map(({ id }) => ({ id, everyone: true })),
    );
    await waitFor('they go', 10, async () => !(await byText(b.page, 'five')));
    check(!(await byText(b.page, 'four')) && !(await byText(b.page, 'five')), 'two deleted together go there');
    check((await sent(a.page)).length === 1, 'in one batch');

    // What was written is on the device at once, not a moment later.
    const saved = await a.page.evaluate(async () => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');
      const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
      const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');

      store.dispatch(sendMessage('manual', 'saved now'));

      const { id } = store.getState().chat.conversations.manual.at(-1);

      // Behind the saves already asked for, without asking for one.
      return historySaver.run(async () => (await data.messagesById('manual', [id])).length);
    });

    check(saved === 1, 'our own text is saved at once');
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

await runParts({
  'pair chromium': () => pair(chromium, 'Chromium'),
  'pair webkit': () => pair(webkit, 'WebKit'),
});
