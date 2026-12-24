// How much the app draws, counted (not timed, so a busy machine says the same): components run when a chat with 300
// messages opens, a text or a reaction comes, another chat gets a text, and one is written. A change in the open chat
// asks each message's row once, which gives back what it kept, and draws only the changed one. The limits are a little
// over what it takes today: over one, find what draws for nothing (see Performance in CLAUDE.md) instead of raising it;
// far under, lower it.
//   npm run e2e -- performance
import { chromium } from 'playwright';
import { addContact } from './lib/addContact.mjs';
import { countDraws, drawsOf } from './lib/countDraws.mjs';
import { dispatch } from './lib/dispatch.mjs';
import { newUser } from './lib/newUser.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';
import { fakeWorldTime } from './worldTime.mjs';

const { check, note, section } = report;

const MESSAGES = 300;
const CHAT = 'store/chat/chatSlice.ts';

const atMost = (what, draws, limit) => {
  note(`${what}: ${draws}`);
  check(draws > 0 && draws <= limit, `${what} draws at most ${limit} parts (${draws})`);
};

const drawing = async () => {
  section('what is drawn');

  const { browser, page } = await newUser(chromium, 'A', {
    ready: async (context) => {
      await countDraws(context);
      await fakeWorldTime(context, () => Date.now());
    },
    serviceWorkers: 'block',
    viewport: { width: 1000, height: 700 },
  });

  // Messages from before the clock was checked take their time from the check, and are drawn again: rare in life, but
  // here it would be all of them.
  await page.waitForFunction(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');

    return store.getState().app.clockOff !== null;
  });

  await addContact(page, { id: 'friend', name: 'Friend' });
  await addContact(page, { id: 'other', name: 'Other' });
  await page.evaluate(async (count) => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { messageQueued, messagesSent, peerTextReceived } = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
    const { sessionStatusChanged } = await import('/web-rtc-chat/src/store/sessions/sessionsSlice.ts');
    const { SessionStatus } = await import('/web-rtc-chat/src/store/sessions/types.ts');

    // Or the app would try to reach them meanwhile, and draw that.
    store.dispatch(sessionStatusChanged({ key: 'friend', status: SessionStatus.Connected }));

    for (let i = 0; i < count; i += 1) {
      if (i % 2) {
        store.dispatch(messageQueued({ key: 'friend', id: `m${i}`, text: `ours ${i}` }));
        store.dispatch(messagesSent({ key: 'friend', ids: [`m${i}`] }));
      } else {
        store.dispatch(peerTextReceived({ key: 'friend', id: `p.${i}`, text: `theirs ${i}` }));
      }
    }
  }, MESSAGES);

  const box = page.getByPlaceholder('Type a message…');

  atMost(`opening a chat with ${MESSAGES} messages`, await drawsOf(page, async () => {
    await page.getByText('Friend', { exact: true }).first().click();
    await box.waitFor();
  }), 4200);
  atMost('a text that comes', await drawsOf(page, () => (
    dispatch(page, CHAT, 'peerTextReceived', { key: 'friend', id: 'p.new', text: 'hello' })
  )), 330);
  atMost('a reaction that comes', await drawsOf(page, () => (
    dispatch(page, CHAT, 'peerReacted', { key: 'friend', id: 'm299', emoji: '👍' })
  )), 330);
  atMost('a text in another chat', await drawsOf(page, () => (
    dispatch(page, CHAT, 'peerTextReceived', { key: 'other', id: 'p.other', text: 'hello' })
  )), 15);
  await box.click();
  atMost('writing ten letters', await drawsOf(page, () => page.keyboard.type('ten letter', { delay: 30 })), 30);

  await browser.close();
};

await runParts({ drawing });
