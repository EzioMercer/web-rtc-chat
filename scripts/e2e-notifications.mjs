// What is new, told while the app is open (features/notifications). On a computer: the sound (made by the app: its
// notes are counted), the count in the tab's title, both without snoozed chats, no sound in a call nor for the open
// chat, and no banner, as the list is there. On phones, also in Arabic: the banner while a chat or a window fills the
// screen; "New message", then "3 new messages" in the same one; names and words only once chosen; a tap opens the chat
// (closing the windows over it) or the list for several; X, Escape, a swipe up or to a side sends it away and a short
// one doesn't; it goes by itself, not while it is pointed at; it goes when its messages are read or deleted.
// The system's notifications (in full Chromium, the only one here that shows them): in another window, one for all
// messages and one for a call, following what is deleted, read, answered or missed; a tap; never with our sound; none
// left after a reload; nothing in them says whose they are unless chosen. The settings window: what each box saves
// (kept after a reload), the browser asked only when it is ticked, and what it says when that is refused or can't be.
//   npm run e2e -- notifications [--shots=folder]
import { chromium, devices, firefox, webkit } from 'playwright';
import { addContact } from './lib/addContact.mjs';
import { dispatch } from './lib/dispatch.mjs';
import { newUser } from './lib/newUser.mjs';
import { pause } from './lib/pause.mjs';
import { run } from './lib/run.mjs';
import { runParts } from './lib/runParts.mjs';
import { shot } from './lib/shot.mjs';
import { SHOTS } from './lib/shots.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { report } from './report.mjs';

const { check, section } = report;

const NO_END = 8.64e15;
// What comes is gathered this long (GATHER_MS), then a little more: enough to prove that nothing is told.
const NOTHING_MS = 700;
// Two sounds are at least this far apart (CHIME_EVERY_MS).
const NEXT_SOUND_MS = 3100;
const TITLE = 'P2P WebRTC Chat';

// Counts the notes the app plays (each chime has two, of three tones each). Firefox starts no sound without a sound
// device, which a container lacks: there it says it did.
const countNotes = context => context.addInitScript(() => {
  if (navigator.userAgent.includes('Firefox')) {
    AudioContext.prototype.resume = () => Promise.resolve();
  }

  const make = AudioContext.prototype.createOscillator;

  window.notes = 0;
  AudioContext.prototype.createOscillator = function count() {
    window.notes += 1;

    return make.call(this);
  };
});

const user = (type, name, device, more = {}) => newUser(type, name, {
  locale: 'en-GB',
  ...device,
  ...(SHOTS && !device.isMobile ? { deviceScaleFactor: 2 } : {}),
  ready: countNotes,
  ...more,
});

// Texts from a contact, unread.
const receive = (page, key, ...ids) => run(page, `
  a.ids.forEach((id) => {
    store.dispatch(chat.peerTextReceived({ key: a.key, id, text: 'Words of ' + id }));
    store.dispatch(chat.unreadArrived({ key: a.key, id }));
  });
`, { key, ids });

const choose = (page, chosen) => dispatch(page, 'store/settings/settingsSlice.ts', 'notificationsChosen', chosen);

const open = (page, key) => dispatch(page, 'store/thunks/chat/selectConversation.ts', 'selectConversation', key);

const selected = page => run(page, 'return store.getState().ui.selected;');

const banner = page => page.locator('section[aria-label="Notifications"]');

const says = async (page, words) => waitFor(`"${words}"`, 3, async () => (
  await banner(page).count() === 1
  && (await banner(page).getByRole('button').first().innerText()).replace(/\s*\n\s*/g, ' / ') === words));

const gone = page => waitFor('no banner', 3, async () => await banner(page).count() === 0);

const chimes = async page => (await page.evaluate(() => window.notes)) / 6;

const computer = async (type) => {
  section(`On a computer: ${type.name()}`);

  const { browser, page } = await user(type, type.name(), { viewport: { width: 1000, height: 700 } });

  await addContact(page, { id: 'ali', name: 'Ali' });
  await addContact(page, { id: 'bea', name: 'Bea' });
  await addContact(page, { id: 'cem', name: 'Cem', snoozedUntil: NO_END });
  await page.locator('nav').first().click({ position: { x: 5, y: 5 } });
  check(await page.title() === TITLE, 'nothing unread: only the app\'s name in the tab');

  await receive(page, 'ali', 'one', 'two');
  check(await waitFor('the count', 3, async () => await page.title() === `(2) ${TITLE}`), 'then how many are unread');
  check(await waitFor('a sound', 3, async () => await chimes(page) === 1), 'two at once: one sound');
  await receive(page, 'bea', 'three');
  await pause(NOTHING_MS);
  check(await chimes(page) === 1, 'the next right after it: no second sound');
  check(await page.title() === `(3) ${TITLE}`, 'but counted');
  check(await banner(page).count() === 0, 'no banner: the list shows it');
  await pause(NEXT_SOUND_MS - NOTHING_MS);

  // Snoozed.
  await receive(page, 'cem', 'four');
  await pause(NOTHING_MS);
  check(await chimes(page) === 1 && await page.title() === `(3) ${TITLE}`, 'nothing from a snoozed chat');

  // Turned off.
  await choose(page, { sound: false });
  await receive(page, 'bea', 'five');
  await pause(NOTHING_MS);
  check(await chimes(page) === 1, 'no sound when it is off');
  await choose(page, { sound: true });

  // In a call.
  await run(page, `
    const call = await import('/web-rtc-chat/src/store/call/callSlice.ts');

    store.dispatch(call.callStarted({ key: 'bea', status: 3, video: false, echoGuard: false }));
  `);
  await receive(page, 'ali', 'six');
  await pause(NOTHING_MS);
  check(await chimes(page) === 1, 'nor in a call');
  await run(page, `
    const call = await import('/web-rtc-chat/src/store/call/callSlice.ts');

    store.dispatch(call.callEnded());
  `);

  // The open chat: they are looking at it.
  await open(page, 'ali');
  await receive(page, 'ali', 'seven');
  await pause(NOTHING_MS);
  check(await chimes(page) === 1, 'nor for the chat they look at');
  // From the same place in another window, it is.
  await page.evaluate(() => {
    document.hasFocus = () => false;
    window.dispatchEvent(new Event('blur'));
  });
  await receive(page, 'ali', 'eight');
  check(
    await waitFor('a sound', 3, async () => await chimes(page) === 2),
    'but in another window, also for the open chat',
  );

  await browser.close();
};

// A finger from the banner's middle by these pixels, in a few steps.
const swipe = (page, dx, dy) => banner(page).evaluate(async (element, by) => {
  const box = element.getBoundingClientRect();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const button = element.querySelector('button');

  const send = (type, far) => button.dispatchEvent(new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    clientX: x + by.dx * far,
    clientY: y + by.dy * far,
  }));

  let moved = null;

  send('pointerdown', 0);

  for (const far of [0.3, 0.6, 1]) {
    send('pointermove', far);
    await new Promise(resolve => requestAnimationFrame(resolve));
    moved = element.getBoundingClientRect();
  }

  send('pointerup', 1);
  button.click();

  return { x: Math.round(moved.x - box.x), y: Math.round(moved.y - box.y) };
}, { dx, dy });

const phone = async (label, type, device) => {
  section(`On a phone: ${label}`);

  const { browser, page } = await user(type, label, device);

  await addContact(page, { id: 'ali', name: 'Ali' });
  await addContact(page, { id: 'bea', name: 'Bea' });
  await receive(page, 'bea', 'one');
  await pause(NOTHING_MS);
  check(await banner(page).count() === 0, 'the list is on screen: no banner');

  // In a chat.
  await open(page, 'ali');
  await receive(page, 'ali', 'hello');
  await pause(NOTHING_MS);
  check(await banner(page).count() === 0, 'nor for the open chat');
  await receive(page, 'bea', 'two');
  check(await says(page, 'New message'), 'one in another chat: that there is one, not whose');
  await shot(page, `${label}-1-one`);

  const box = await banner(page).boundingBox();
  const { width } = page.viewportSize();

  check(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y < 30, 'at the top, inside the screen');

  const small = await banner(page).locator('button').evaluateAll(buttons => buttons
    .map(b => b.getBoundingClientRect()).filter(b => b.width < 44 || b.height < 44).length);

  check(small === 0, 'big enough for a finger');
  await receive(page, 'bea', 'three', 'four');
  check(await says(page, '3 new messages'), 'more: the same one says how many');

  // What they choose to see.
  await choose(page, { names: true });
  check(await says(page, 'Bea / 3 new messages'), 'names, once chosen');
  await shot(page, `${label}-2-names`);
  await choose(page, { text: true });
  check(await says(page, 'Bea · 3 new messages / Words of four'), 'and the newest one\'s words');
  await shot(page, `${label}-3-words`);
  await choose(page, { names: false });
  check(await says(page, '3 new messages / Words of four'), 'or the words alone');
  await choose(page, { text: false });
  await banner(page).getByRole('button').first().click();
  check(await selected(page) === 'bea' && await gone(page), 'a tap opens that chat');

  // Read or deleted meanwhile.
  await open(page, 'ali');
  await receive(page, 'bea', 'five');
  await says(page, 'New message');
  await dispatch(page, 'store/chat/chatSlice.ts', 'messageDeleted', { key: 'bea', id: 'five' });
  check(await gone(page), 'its message deleted: it goes');
  await receive(page, 'bea', 'six');
  await says(page, 'New message');
  await dispatch(page, 'store/thunks/seen/markChatsRead.ts', 'markChatsRead', ['bea']);
  check(await gone(page), 'or read: it goes');

  // Sent away.
  await receive(page, 'bea', 'seven');
  await says(page, 'New message');
  await banner(page).getByRole('button', { name: 'Close' }).click();
  check(await gone(page) && await selected(page) === 'ali', 'X sends it away');

  for (const [dx, dy, way] of [[0, -80, 'up'], [-120, 0, 'to the left'], [120, 0, 'to the right']]) {
    await receive(page, 'bea', `swipe${dx}${dy}`);
    await says(page, 'New message');

    const moved = await swipe(page, dx, dy);

    check(
      Math.abs(moved.x - dx) < 3 && Math.abs(moved.y - dy) < 3,
      `a finger ${way}: it follows (${moved.x}, ${moved.y})`,
    );
    check(await gone(page) && await selected(page) === 'ali', 'and goes, opening nothing');
  }

  await receive(page, 'bea', 'short');
  await says(page, 'New message');

  const moved = await swipe(page, 20, 0);

  await pause(400);

  const back = await banner(page).boundingBox();

  check(moved.x === 20 && Math.abs(back.x - box.x) < 2, 'let go too soon: it slides back');
  check(await selected(page) === 'ali', 'and that isn\'t a tap');
  await swipe(page, 0, 60);
  await pause(300);
  check(Math.abs((await banner(page).boundingBox()).y - box.y) < 2, 'down it doesn\'t move');
  await banner(page).getByRole('button').first().focus();
  await page.keyboard.press('Escape');
  check(await gone(page), 'Escape in it sends it away');

  // Over a window, where the rest of the page is out of reach.
  await open(page, null);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Privacy' }).click();
  await receive(page, 'bea', 'eight');
  check(await says(page, 'New message'), 'a window fills the screen: also there');
  await shot(page, `${label}-4-window`);
  await banner(page).getByRole('button').first().focus();
  await page.keyboard.press('Escape');
  check(
    await gone(page) && await page.locator('dialog[open]').count() === 1,
    'Escape in it closes only the banner, not the window',
  );
  await receive(page, 'bea', 'eight-again');
  await says(page, 'New message');
  await banner(page).getByRole('button').first().click();
  check(
    await selected(page) === 'bea' && await waitFor('no window', 3, async () => (
      await page.locator('dialog[open]').count() === 0)),
    'a tap closes the window and opens the chat',
  );

  // From two chats: the list.
  await addContact(page, { id: 'cem', name: 'Cem' });
  await open(page, 'cem');
  await choose(page, { names: true });
  await receive(page, 'ali', 'nine');
  await receive(page, 'bea', 'ten');
  check(await says(page, '2 new messages / Ali, Bea'), 'from two chats');
  await shot(page, `${label}-5-two`);
  await banner(page).getByRole('button').first().click();
  check(await selected(page) === null && await gone(page), 'a tap shows the list');

  // Turned off.
  await open(page, 'cem');
  await choose(page, { banner: false });
  await receive(page, 'bea', 'eleven');
  await pause(NOTHING_MS);
  check(await banner(page).count() === 0, 'no banner when it is off');

  await browser.close();
};

// They are in another window of the device, or back in the app.
const lookAway = (page, away) => page.evaluate((gone) => {
  document.hasFocus = () => !gone;
  window.dispatchEvent(new Event(gone ? 'blur' : 'focus'));
}, away);

// What the system shows for the app.
const notices = page => page.evaluate(async () => {
  const registration = await navigator.serviceWorker.getRegistration();

  return (await registration.getNotifications())
    .map(({ tag, title, body, silent, data }) => ({ tag, title, body, silent: silent === true, data }));
});

const shows = (page, ...wanted) => {
  let found = [];

  return waitFor(`the system showing ${JSON.stringify(wanted)}`, 3, async () => {
    found = (await notices(page)).map(({ title, body }) => [title, body].filter(Boolean).join(' / ')).sort();

    return JSON.stringify(found) === JSON.stringify([...wanted].sort());
  }).then((done) => {
    if (!done) {
      report.note(`it shows ${JSON.stringify(found)}`);
    }

    return done;
  });
};

// A tap on the system's notification with this tag, as the service worker hears it.
const tap = (context, tag) => context.serviceWorkers()[0].evaluate(async (wanted) => {
  const [notification] = await self.registration.getNotifications({ tag: wanted });

  self.dispatchEvent(new self.NotificationEvent('notificationclick', { notification }));
}, tag);

const callAction = (page, source) => run(page, `
  const call = await import('/web-rtc-chat/src/store/call/callSlice.ts');
  const { endCall } = await import('/web-rtc-chat/src/store/thunks/call/endCall.ts');

  ${source}
`);

const ring = (page, key) => callAction(page, `
  store.dispatch(call.callStarted({ key: '${key}', status: 2, video: false, echoGuard: false }));
`);

const system = async () => {
  section('The system\'s notifications');

  const { browser, context, page } = await user(chromium, 'system', { viewport: { width: 1000, height: 700 } }, {
    launch: { channel: 'chromium' },
    permissions: ['notifications'],
  });

  await addContact(page, { id: 'ali', name: 'Ali' });
  await addContact(page, { id: 'bea', name: 'Bea' });
  await addContact(page, { id: 'cem', name: 'Cem', snoozedUntil: NO_END });
  await page.locator('nav').first().click({ position: { x: 5, y: 5 } });

  // Allowed by the browser, not turned on here.
  await lookAway(page, true);
  await receive(page, 'bea', 'zero');
  check(await waitFor('a sound', 3, async () => await chimes(page) === 1), 'off: only the sound');
  check((await notices(page)).length === 0, 'and nothing of the system\'s');
  await choose(page, { system: true });

  // Messages.
  await receive(page, 'ali', 'one');
  check(await shows(page, 'New message'), 'on: that there is a new message');

  const [first] = await notices(page);

  check(first.tag === 'news' && !first.data && !first.silent, 'nothing else in it, with the system\'s sound');
  await receive(page, 'ali', 'two', 'three');
  check(await shows(page, '3 new messages'), 'more: the same one says how many');
  await receive(page, 'cem', 'four');
  await pause(NOTHING_MS);
  check(await shows(page, '3 new messages'), 'nothing from a snoozed chat');
  check(await chimes(page) === 1 && await banner(page).count() === 0, 'without our sound or banner');
  await choose(page, { names: true, text: true });
  check(await shows(page, 'Ali · 3 new messages / Words of three'), 'names and words once chosen');
  await dispatch(page, 'store/chat/chatSlice.ts', 'messageDeleted', { key: 'ali', id: 'three' });
  check(await shows(page, 'Ali · 2 new messages / Words of two'), 'one deleted: its words are gone');
  check((await notices(page))[0].silent, 'without a sound');
  await dispatch(page, 'store/chat/chatSlice.ts', 'messageDeleted', { key: 'ali', id: 'two' });
  await dispatch(page, 'store/chat/chatSlice.ts', 'messageDeleted', { key: 'ali', id: 'one' });
  check(await shows(page), 'all deleted: it is gone');
  await choose(page, { names: false, text: false });

  // Read in the app.
  await receive(page, 'ali', 'five');
  await shows(page, 'New message');
  await lookAway(page, false);
  await pause(NOTHING_MS);
  check(await shows(page, 'New message'), 'back in the app: it stays while not read');
  await open(page, 'ali');
  check(await shows(page), 'read: it is gone');

  // The open chat, while they are in another window: a message can be on screen with nobody looking.
  await lookAway(page, true);
  await receive(page, 'ali', 'six');
  check(await shows(page, 'New message'), 'one in the open chat, in another window: told too');
  await lookAway(page, false);
  check(await shows(page), 'and gone once they look');

  // A tap.
  await open(page, null);
  await lookAway(page, true);
  await receive(page, 'bea', 'seven');
  await shows(page, 'New message');
  await page.getByRole('button', { name: 'Settings' }).click();
  await tap(context, 'news');
  check(await waitFor('the chat open', 3, async () => await selected(page) === 'bea'), 'a tap opens the chat');
  check(
    await waitFor('no window', 3, async () => await page.locator('dialog[open]').count() === 0),
    'and closes the window over it',
  );
  check(await shows(page), 'and it is gone');

  // Calls.
  await ring(page, 'cem');
  check(await shows(page, 'Incoming call'), 'a call, also from a snoozed chat');
  await tap(context, 'call');
  check(await waitFor('the chat open', 3, async () => await selected(page) === 'cem'), 'a tap opens its chat');
  await callAction(page, 'store.dispatch(call.callActive());');
  check(await shows(page), 'answered: gone');
  await receive(page, 'bea', 'eight');
  await shows(page, 'New message');
  check((await notices(page))[0].silent, 'a message in a call comes without a sound');
  await callAction(page, 'store.dispatch(endCall(\'notice.callEnded\'));');
  await choose(page, { names: true });
  await ring(page, 'cem');
  check(await shows(page, 'Bea / New message', 'Cem / Incoming call'), 'with a name once chosen');
  await callAction(page, 'store.dispatch(endCall(\'notice.missedCall\'));');
  check(await shows(page, 'Bea / New message', 'Cem / Missed call'), 'nobody answered: a missed call');
  await lookAway(page, false);
  check(await shows(page, 'Bea / New message'), 'gone once they are back');
  await ring(page, 'cem');
  await pause(NOTHING_MS);
  check(await shows(page, 'Bea / New message'), 'none for a call that rings while they look');
  await callAction(page, 'store.dispatch(endCall(\'notice.callDeclined\'));');

  // Turned off, and what is left when the page goes.
  await choose(page, { system: false });
  check(await shows(page), 'turned off: gone');
  await choose(page, { system: true });
  await lookAway(page, true);
  await receive(page, 'bea', 'nine');
  await shows(page, 'Bea / New message');
  await page.reload();
  await page.locator('nav').first().waitFor();
  check(await shows(page), 'and none is left after a reload');

  await browser.close();
};

const arabic = async () => {
  section('On a phone, in Arabic');

  const { browser, page } = await user(chromium, 'arabic', devices['Pixel 7']);

  await addContact(page, { id: 'ali', name: 'سارة' });
  await addContact(page, { id: 'bea', name: 'عمر' });
  await dispatch(page, 'store/thunks/app/setLanguage.ts', 'setLanguage', 'ar');
  await choose(page, { names: true, text: true });
  await open(page, 'ali');
  await receive(page, 'bea', 'one', 'two', 'three');

  const box = page.locator('section[aria-label="الإشعارات"]');

  await box.waitFor();
  await pause(300);
  await shot(page, 'arabic-1-words');

  const [button, close] = await Promise.all([
    box.getByRole('button').first().boundingBox(),
    box.getByRole('button').last().boundingBox(),
  ]);

  check(close.x + close.width <= button.x + 1, 'its X is on the left');

  const [title, words] = await box.locator('button [dir="auto"]').evaluateAll(parts => parts.map((part) => {
    const range = document.createRange();

    range.selectNodeContents(part);

    return Math.round(range.getBoundingClientRect().right);
  }));

  check(Math.abs(title - words) < 3, `English words under the Arabic name, not on the other side (${title}, ${words})`);
  check(await box.getByText('عمر · 3 رسائل جديدة').count() === 1, 'in Arabic, with its plural');

  await browser.close();
};

const saved = page => run(page, 'return store.getState().settings.notifications;');

const openSettings = async (page) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Notifications' }).click();
  await page.getByRole('heading', { name: 'What notifications show' }).waitFor();
};

const settings = async () => {
  section('The settings window');

  const { browser, context, page } = await user(chromium, 'settings', { viewport: { width: 1000, height: 900 } }, {
    launch: { channel: 'chromium' },
  });

  const box = name => page.getByRole('checkbox', { name });

  const DEVICE = 'Show the device\'s notifications';

  await page.evaluate(() => {
    const ask = Notification.requestPermission.bind(Notification);

    window.asked = 0;
    Notification.requestPermission = () => {
      window.asked += 1;

      return ask();
    };
  });
  await openSettings(page);
  await shot(page, 'settings-1-start');

  const start = [];

  for (const name of ['Play a sound', 'Show a banner at the top', DEVICE, 'Show names', 'Show message text']) {
    start.push(await box(name).isChecked());
  }

  check(start.join() === 'true,true,false,false,false', 'at first: a sound and the banner, nothing private');
  check(await page.evaluate(() => window.asked) === 0, 'the browser isn\'t asked by opening it');

  // Nobody answers for the user here: the browser refuses.
  await box(DEVICE).click();
  check(
    await waitFor('the refusal', 3, async () => await page.getByRole('alert').getByText('are blocked').count() === 1),
    'ticked but refused: it says so',
  );
  check(!(await box(DEVICE).isChecked()) && !(await saved(page)).system, 'and stays off');
  await shot(page, 'settings-2-blocked');

  await context.grantPermissions(['notifications']);
  await box(DEVICE).click();
  check(await waitFor('it on', 3, async () => await box(DEVICE).isChecked()), 'allowed: it is on');
  check(await page.getByRole('alert').count() === 0, 'and the warning is gone');
  await box('Play a sound').click();
  await box('Show a banner at the top').click();
  await box('Show names').click();
  await box('Show message text').click();
  await shot(page, 'settings-3-on');

  const chosen = { sound: false, banner: false, system: true, names: true, text: true };

  const same = async () => JSON.stringify(Object.entries(await saved(page)).sort())
    === JSON.stringify(Object.entries(chosen).sort());

  check(await same(), 'each box is saved');
  await pause(500);
  await page.reload();
  await page.locator('nav').first().waitFor();
  check(await waitFor('the choices back', 3, same), 'and kept after a reload');

  await browser.close();

  // Where it can't be.
  const phoneUser = await user(webkit, 'settings-iphone', devices['iPhone 13']);

  await phoneUser.page.evaluate(() => delete window.Notification);
  await openSettings(phoneUser.page);

  const device = phoneUser.page.getByRole('checkbox', { name: DEVICE });

  check(await device.isDisabled(), 'an iPhone\'s browser: it can\'t be ticked');
  check(
    await phoneUser.page.getByText('only in the app on the Home Screen').count() === 1,
    'and it says where it works',
  );
  await device.scrollIntoViewIfNeeded();
  await shot(phoneUser.page, 'settings-4-iphone');
  await phoneUser.browser.close();
};

// How long it stays, and that it slides.
const time = async (label, type, device) => {
  section(`Coming and going: ${label}`);

  const { browser, page } = await user(type, label, device, { reducedMotion: 'no-preference' });

  await addContact(page, { id: 'ali', name: 'Ali' });
  await addContact(page, { id: 'bea', name: 'Bea' });
  await open(page, 'ali');

  // Its place in every frame from now on.
  await page.evaluate(() => {
    window.tops = [];

    const look = () => {
      const top = document.querySelector('section[aria-label="Notifications"]')?.getBoundingClientRect().top;

      window.tops.push(top === undefined ? null : Math.round(top));
      requestAnimationFrame(look);
    };

    look();
  });

  const start = Date.now();

  await receive(page, 'bea', 'one');
  await says(page, 'New message');
  check(await waitFor('it gone by itself', 9, async () => await banner(page).count() === 0), 'it goes by itself');

  const stayed = Date.now() - start;

  check(stayed > 5000 && stayed < 8000, `after about 5 seconds (${stayed} ms)`);

  const tops = (await page.evaluate(() => window.tops)).filter(top => top !== null);
  const rest = Math.max(...tops);

  check(tops[0] < 0 && tops.at(-1) < 0, `it slides in and out over the edge (${tops[0]}, ${rest}, ${tops.at(-1)})`);

  // Not while it is used.
  await receive(page, 'bea', 'two');
  await says(page, 'New message');
  await banner(page).getByRole('button').first().focus();
  await pause(5600);
  check(await banner(page).count() === 1, 'it stays while it has the focus');
  await page.evaluate(() => document.activeElement.blur());
  check(await waitFor('it gone then', 9, async () => await banner(page).count() === 0), 'and goes after');

  await browser.close();
};

await runParts({
  'computer chromium': () => computer(chromium),
  'computer firefox': () => computer(firefox),
  'computer webkit': () => computer(webkit),
  'system chromium': system,
  settings,
  'phone iphone': () => phone('iphone', webkit, devices['iPhone 13']),
  'phone android': () => phone('android', chromium, devices['Pixel 7']),
  'phone arabic': arabic,
  'time iphone': () => time('iphone', webkit, devices['iPhone 13']),
  'time android': () => time('android', chromium, devices['Pixel 7']),
});
