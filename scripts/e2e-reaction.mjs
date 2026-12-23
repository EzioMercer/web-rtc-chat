// Reactions: two browsers connected by hand-copied codes (the manual connection stands in for a contact, as in
// e2e-pin, so the chat is saved). The quick reactions above the menu's actions (not on ours that hasn't left, ◷), a
// reaction on both sides and confirmed, theirs and ours on one message, the same one counted twice, a chip's tap
// taking ours away or reacting the same, the same one chosen again taking it away, one replacing another, a reaction
// lost on the way sent again and confirmed, a double-click (❤️, again: taken away, no word selected), any other emoji
// through + (its window), kept after a reload, none offered in a blocked chat. Chromium with Chromium, then Chromium
// with WebKit (Firefox can't connect to another browser in the cloud container). Then on an iPhone, an Android phone,
// a computer and in Arabic: a tap's menu waiting for a second tap, a double tap reacting without a menu, the wait
// learned from the double taps, the chips on a text, a file and a location, the menu and the + window, with
// screenshots if a folder is given. It reaches into the app's modules, which only the dev server serves:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-reaction.mjs [folder]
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

// `device`: a viewport, or one of Playwright's phones. `locale`: the device's language.
const user = async (type, name, device = { width: 1000, height: 800 }, locale = 'en-US') => {
  // Chromium hides its addresses behind names WebKit can't look up.
  const browser = await type.launch(type === chromium
    ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }
    : {});
  const context = await newContext(browser, {
    ...(device.width ? { viewport: device, deviceScaleFactor: 2 } : device),
    locale,
  });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.goto(URL);

  return { browser, context, page };
};

const createIdentity = async (page, arabic = false) => {
  await page.getByText(arabic ? 'بلا حماية' : 'No protection', { exact: true }).click();
  await page.getByRole('button', { name: arabic ? 'إنشاء هويتي' : 'Create my identity' }).click();
  await page.getByRole('button', { name: arabic ? 'الإعدادات' : 'Settings' }).waitFor();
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

const run = (page, source, arg) => page.evaluate(
  async ({ s, a }) => new Function('a', `return (async () => { ${s} })();`)(a),
  { s: source, a: arg },
);

const MODULES = `
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const ui = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');
`;

// The manual chat opened as if connected (without a connection it shows its setup instead), to draw it.
const showManual = page => run(page, `${MODULES}
  const manual = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');
  store.dispatch(ui.conversationSelected('manual'));
  store.dispatch(manual.connected([]));
`);

const messages = page => run(page, `${MODULES}
  return store.getState().chat.conversations.manual ?? [];
`);

const find = async (page, test) => (await messages(page)).find(test);

const byText = (page, text) => find(page, m => m.text === text);

// A message's reactions, {} for none.
const reactionsOf = async (page, id) => (await find(page, m => m.id === id))?.reactions ?? {};

const same = (reactions, expected) => JSON.stringify(reactions) === JSON.stringify(expected);

// Waits until message `id` on `page` has exactly these reactions; notes what it has otherwise.
const reacted = async (page, id, expected, what) => {
  const done = await waitFor(what, 10, async () => same(await reactionsOf(page, id), expected));

  if (!done) {
    note(`${what}: ${JSON.stringify(await reactionsOf(page, id))}`);
  }

  return done;
};

const waiting = page => run(page, `${MODULES}
  return store.getState().chat.waiting.manual ?? [];
`);

const arrived = (page, test, what) => waitFor(what, 15, async () => Boolean(await find(page, test)));

const sendText = (page, text) => run(page, `${MODULES}
  const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');
  store.dispatch(sendMessage('manual', a));
`, text);

const dispatchChat = (page, name, payload) => run(page, `${MODULES}
  store.dispatch(chat[a.name](a.payload));
`, { name, payload });

const sendPendingIn = page => run(page, `${MODULES}
  const { sendPending } = await import('/web-rtc-chat/src/store/thunks/chat/sendPending.ts');
  store.dispatch(sendPending('manual'));
`);

const setBlocked = (page, blocked) => run(page, `${MODULES}
  const { blockedSet } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  store.dispatch(blockedSet({ id: 'manual', blocked: a }));
`, blocked);

const doubleTapWait = page => page.evaluate(async () => {
  const { doubleTaps } = await import('/web-rtc-chat/src/features/chat/MessageList/doubleTaps.ts');

  return doubleTaps.wait();
});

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

const bubble = (page, id) => page.locator(`[data-id="${id}"]`);

const menu = page => page.getByRole('menu');

// The quick reactions in a message's menu, as their texts, the + last; [] where there are none.
const quickReactions = async (page, id) => {
  await bubble(page, id).click({ button: 'right' });

  const row = menu(page).getByRole('group', { name: 'Reactions' });
  const found = await row.count()
    ? await row.locator('button').evaluateAll(buttons => buttons
        .map(button => button.getAttribute('aria-label') ?? button.textContent))
    : [];

  await page.keyboard.press('Escape');

  return found;
};

const reactFromMenu = async (page, id, emoji) => {
  await bubble(page, id).click({ button: 'right' });
  await menu(page).getByRole('menuitemradio', { name: emoji, exact: true }).click();
};

// The chips under a message: each one's text (the emoji and a count past one) and whether it is ours.
const chips = (page, id) => bubble(page, id).locator('[role="group"] button')
  .evaluateAll(buttons => buttons.map(button => `${button.textContent}${button.ariaPressed === 'true' ? '*' : ''}`));

const chipsAre = (page, id, expected, what) => waitFor(
  what,
  10,
  async () => (await chips(page, id)).join() === expected.join(),
);

const pair = async (typeB, nameB) => {
  section(`Chromium and ${nameB}: the menu`);

  const a = await user(chromium, 'A');
  const b = await user(typeB, nameB);

  try {
    await createIdentity(a.page);
    await createIdentity(b.page);
    await connect(a.page, b.page);
    await pretendContact(a.page);
    await pretendContact(b.page);

    for (const text of ['one', 'two']) {
      await sendText(a.page, text);
    }

    await sendText(b.page, 'three');
    check(await arrived(b.page, m => m.text === 'two', 'A\'s texts'), 'B gets A\'s texts');
    check(await arrived(a.page, m => m.text === 'three', 'B\'s text'), 'A gets B\'s text');
    await waitFor('confirmed', 5, async () => (await messages(a.page)).every(m => !m.pending));

    const one = (await byText(a.page, 'one')).id;
    const three = (await byText(b.page, 'three')).id;

    check(
      (await quickReactions(a.page, one)).join() === '👍,❤️,😂,😮,😢,🙏,More reactions',
      'ours ✓✓: the six quick reactions and +',
    );
    check((await quickReactions(a.page, `p.${three}`)).length === 7, 'theirs: the same');
    await dispatchChat(a.page, 'messageQueued', { key: KEY, id: 'waiting1', text: 'not sent yet' });
    check((await quickReactions(a.page, 'waiting1')).length === 0, 'ours that hasn\'t left (◷): none');
    await dispatchChat(a.page, 'messageDeleted', { key: KEY, id: 'waiting1' });

    section(`Chromium and ${nameB}: both sides`);
    await reactFromMenu(a.page, `p.${three}`, '👍');
    check(await chipsAre(a.page, `p.${three}`, ['👍*'], 'A\'s chip'), 'A: our chip, standing out');
    check(await reacted(b.page, three, { theirs: '👍' }, 'B got it'), 'B gets it');
    check(await chipsAre(b.page, three, ['👍'], 'B\'s chip'), 'B: their chip');
    check(await reacted(a.page, `p.${three}`, { mine: '👍' }, 'confirmed'), 'B confirms it');
    check(!(await waiting(a.page)).includes(`p.${three}`), 'nothing left waiting');

    await reactFromMenu(b.page, `p.${one}`, '❤️');
    check(await reacted(a.page, one, { theirs: '❤️' }, 'A got B\'s'), 'theirs on our message');

    section(`Chromium and ${nameB}: the chips`);
    await bubble(b.page, three).getByRole('button', { name: '👍' }).click();
    check(await chipsAre(b.page, three, ['👍2*'], 'B: both'), 'a tap on theirs reacts the same: one chip, 2');
    check(await chipsAre(a.page, `p.${three}`, ['👍2*'], 'A: both'), 'and on A');
    await shot(a.page, `${nameB}-1-both`);
    await bubble(a.page, `p.${three}`).getByRole('button', { name: '👍' }).click();
    check(await chipsAre(a.page, `p.${three}`, ['👍'], 'A: only theirs'), 'a tap on ours takes it away');
    check(await reacted(b.page, three, { mine: '👍' }, 'B: only theirs'), 'on B too');

    await reactFromMenu(b.page, three, '👍');
    check(await reacted(b.page, three, {}, 'B took it away'), 'the same one chosen again in the menu: taken away');
    check(await reacted(a.page, `p.${three}`, {}, 'A: none'), 'and on A');

    await reactFromMenu(a.page, `p.${three}`, '😂');
    await reactFromMenu(a.page, `p.${three}`, '😮');
    check(await reacted(b.page, three, { theirs: '😮' }, 'B: replaced'), 'one replacing another');
    check(await reacted(a.page, `p.${three}`, { mine: '😮' }, 'A: confirmed'), 'the last one confirmed');

    section(`Chromium and ${nameB}: lost on the way`);
    await mute(a.page);
    await reactFromMenu(a.page, one, '🙏');
    await pause(500);
    check(same(await reactionsOf(a.page, one), { mine: '🙏', theirs: '❤️', telling: true }), 'it waits');
    check((await waiting(a.page)).includes(one), 'on the waiting list');
    check(same(await reactionsOf(b.page, `p.${one}`), { mine: '❤️' }), 'B didn\'t get it');
    await unmute(a.page);
    await sendPendingIn(a.page);
    check(await reacted(b.page, `p.${one}`, { mine: '❤️', theirs: '🙏' }, 'B got it'), 'sent again: B gets it');
    check(await reacted(a.page, one, { mine: '🙏', theirs: '❤️' }, 'confirmed'), 'and confirms it');

    section(`Chromium and ${nameB}: a double-click`);
    await bubble(a.page, `p.${three}`).locator('[data-text]').dblclick();
    check(
      await waitFor('A: ❤️', 5, async () => (await reactionsOf(a.page, `p.${three}`)).mine === '❤️'),
      'it reacts with ❤️',
    );
    check(await a.page.getByRole('menu').count() === 0, 'no menu');
    check(await a.page.evaluate(() => window.getSelection().isCollapsed), 'no word selected');
    check(await reacted(b.page, three, { theirs: '❤️' }, 'B: ❤️'), 'B gets it');
    await bubble(a.page, `p.${three}`).locator('[data-text]').dblclick();
    check(await reacted(b.page, three, {}, 'B: none'), 'again: taken away');

    section(`Chromium and ${nameB}: any other emoji`);
    await bubble(a.page, `p.${three}`).click({ button: 'right' });
    await menu(a.page).getByRole('menuitem', { name: 'More reactions' }).click();

    const window = a.page.getByRole('dialog', { name: 'Choose a reaction' });

    await window.waitFor();

    const search = window.getByRole('textbox', { name: 'Search' });

    check(await search.evaluate(input => input === document.activeElement), 'the search has focus');
    await waitFor('the grid', 5, async () => await window.locator('section').count() === 9);
    check(
      (await window.locator('section h3').allInnerTexts()).join() === [
        'Smileys and emotions',
        'People and body',
        'Animals and nature',
        'Food and drink',
        'Travel and places',
        'Activities',
        'Objects',
        'Symbols',
        'Flags',
      ].join(),
      'the grid shows Unicode\'s nine groups in order',
    );

    const count = await window.locator('section button').count();

    check(count > 1000 && count <= 1923, `the emojis this browser can draw, each once (${count} of 1923)`);
    check(await window.getByRole('button', { name: 'grinning face', exact: true }).count() === 1, 'each named');
    check(
      await window.getByRole('button', { name: 'Smileys and emotions' }).getAttribute('aria-current') === 'true',
      'the first tab is lit',
    );
    await window.getByRole('button', { name: 'Animals and nature' }).click();
    check(
      await waitFor('the tab', 3, async () => await window.locator('section').nth(2).evaluate((section) => {
        const list = section.parentElement;

        return Math.abs(section.offsetTop - list.scrollTop) < 2;
      })),
      'a tab goes to its group',
    );
    check(
      await window.getByRole('button', { name: 'Animals and nature' }).getAttribute('aria-current') === 'true',
      'and lights up',
    );
    await window.locator('section').nth(0).evaluate((section) => {
      section.parentElement.scrollTop = section.parentElement.querySelectorAll('section')[6].offsetTop + 10;
    });
    check(
      await waitFor('the scroll', 3, async () => (
        await window.getByRole('button', { name: 'Objects' }).getAttribute('aria-current') === 'true'
      )),
      'the lit tab follows the scroll',
    );

    // The emojis shown, in order (the grid's buttons, not the tabs).
    const found = async () => window.locator('[class*="grid"] button')
      .evaluateAll(buttons => buttons.map(button => button.textContent));

    await search.fill('cat');
    await waitFor('found', 3, async () => await window.locator('section').count() === 0);

    const cats = await found();

    check(['😺', '😹', '🐱', '🐈'].every(cat => cats.includes(cat)), `"cat" finds the cats (${cats.join('')})`);
    check(cats.indexOf('🐱') < cats.indexOf('🫴'), 'a whole word before the start of one ("catch")');
    await search.fill('CAT FACE');
    check((await found()).includes('😹') && !(await found()).includes('🐈'), 'every word, any case');
    await search.fill('xyzzy');
    check(await waitFor('nothing', 3, () => window.getByText('No emoji found').isVisible()), 'nothing found');
    await search.fill('unicorn');
    await window.getByRole('button', { name: 'unicorn', exact: true }).click();
    check(await waitFor('closed', 3, async () => await window.count() === 0), 'a tap on an emoji chooses it');
    check(await reacted(b.page, three, { theirs: '🦄' }, 'B: 🦄'), 'B gets it');

    section(`Chromium and ${nameB}: after a reload`);
    await pause(2500);
    await a.page.reload();
    await a.page.getByRole('button', { name: 'Settings' }).waitFor();
    await waitFor('history', 10, async () => (await byText(a.page, 'one')) !== undefined);
    check(same(await reactionsOf(a.page, one), { mine: '🙏', theirs: '❤️' }), 'ours and theirs kept');
    check(same(await reactionsOf(a.page, `p.${three}`), { mine: '🦄' }), 'on their message too');
    await showManual(a.page);
    check(await chipsAre(a.page, one, ['❤️', '🙏*'], 'chips'), 'and the chips');

    section(`Chromium and ${nameB}: blocked`);
    await setBlocked(a.page, true);
    check((await quickReactions(a.page, one)).length === 0, 'no quick reactions');
    check(
      await bubble(a.page, one).getByRole('button', { name: '🙏' }).isDisabled(),
      'the chips only show',
    );
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

// Taps with a finger on a message's words, `gap` ms apart.
const taps = async (page, id, count, gap) => {
  const words = bubble(page, id).locator('[data-text]');

  await words.evaluate(element => element.scrollIntoView({ block: 'center' }));

  const box = await words.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  for (let i = 0; i < count; i++) {
    if (i) {
      await pause(gap);
    }

    await page.touchscreen.tap(x, y);
  }
};

// On a phone or computer, one browser: our messages confirmed by hand.
const drawn = async (label, engine, device, locale = 'en-US') => {
  section(`Drawn: ${label}`);

  const a = await user(engine, label, device, locale);
  const arabic = locale.startsWith('ar');
  const phone = Boolean(device.isMobile);

  try {
    await createIdentity(a.page, arabic);
    await pretendContact(a.page);

    const texts = arabic
      ? ['نلتقي غدًا عند الساعة الخامسة قرب الحديقة', 'حسنًا، سأحضر الخريطة', 'العنوان: شارع النخيل ١٢']
      : ['Meet tomorrow at 5 near the park', 'OK, I will bring the map', 'The address: 12 Palm Street, gate B'];

    await dispatchChat(a.page, 'messageQueued', { key: KEY, id: 'one', text: texts[0] });
    await dispatchChat(a.page, 'changesDelivered', {
      key: KEY,
      signals: [{ t: 0, id: 'one' }],
    });
    await dispatchChat(a.page, 'peerTextReceived', { key: KEY, id: 'p.two', text: texts[1] });
    await dispatchChat(a.page, 'fileAdded', {
      key: KEY,
      file: {
        id: 'p.file',
        from: 'peer',
        name: 'plan.pdf',
        size: 120000,
        mime: 'application/pdf',
        url: null,
        transferred: 120000,
        status: 1,
        at: Date.now(),
        caption: arabic ? 'الخطة' : 'The plan',
      },
    });
    await dispatchChat(a.page, 'peerLocationReceived', {
      key: KEY,
      message: { kind: 2, id: 'p.place', from: 'peer', lat: 40.4093, lng: 49.8671, at: Date.now() },
    });
    await dispatchChat(a.page, 'peerTextReceived', { key: KEY, id: 'p.three', text: texts[2] });
    await dispatchChat(a.page, 'peerReacted', { key: KEY, id: 'one', emoji: '😂' });
    await dispatchChat(a.page, 'peerReacted', { key: KEY, id: 'p.file', emoji: '👍' });
    await dispatchChat(a.page, 'messageReacted', { key: KEY, id: 'p.file', emoji: '👍' });
    await dispatchChat(a.page, 'messageReacted', { key: KEY, id: 'p.place', emoji: '🙏' });
    await showManual(a.page);
    await bubble(a.page, 'p.three').waitFor();

    const wide = await a.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

    check(!wide, 'nothing wider than the screen');
    check(await chipsAre(a.page, 'p.file', ['👍2*'], 'file chips'), 'chips on a file');
    await shot(a.page, `drawn-${label}-1-chips`);

    // The time in a text's corner stays clear of the chips.
    const clear = await a.page.evaluate(() => {
      const message = document.querySelector('[data-id="one"]');
      const chip = message.querySelector('[role="group"] button').getBoundingClientRect();
      const time = message.querySelector('[class*="corner"]').getBoundingClientRect();

      return chip.right <= time.left || chip.left >= time.right || chip.bottom <= time.top;
    });

    check(clear, 'the time in the corner doesn\'t cover the chips');

    if (phone) {
      await taps(a.page, 'p.two', 1, 0);
      await pause(150);
      check(await menu(a.page).count() === 0, 'a tap: no menu yet (it waits for a second tap)');
      check(await waitFor('menu', 3, async () => await menu(a.page).count() === 1), 'then it opens');
      await shot(a.page, `drawn-${label}-2-menu`);
      await a.page.keyboard.press('Escape');
      await pause(200);

      await taps(a.page, 'p.two', 2, 120);
      check(await reacted(a.page, 'p.two', { mine: '❤️', telling: true }, '❤️'), 'a double tap reacts with ❤️');
      await pause(800);
      check(await menu(a.page).count() === 0, 'and opens no menu');

      const learned = await doubleTapWait(a.page);

      check(learned < 500 && learned >= 250, `the wait learned from it (${learned} ms)`);
      await taps(a.page, 'p.two', 2, 120);
      check(await reacted(a.page, 'p.two', { telling: true }, 'taken away'), 'again: taken away (to be sent)');

      // A second tap slower than the wait: the menu opened, and that tap closes it. These browsers don't count one so
      // slow as a double tap; a phone set to slower double taps sends its double-click right after it, as here.
      await taps(a.page, 'p.two', 2, learned + 250);
      await pause(100);
      check(await menu(a.page).count() === 0, 'a slow second tap: the menu it opened is closed again');
      check(same(await reactionsOf(a.page, 'p.two'), { telling: true }), 'not a double tap here: no reaction');
      await bubble(a.page, 'p.two').locator('[data-text]')
        .evaluate(element => element.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 })));
      check(await reacted(a.page, 'p.two', { mine: '❤️', telling: true }, '❤️'), 'with the system\'s double-click: ❤️');

      const longer = await doubleTapWait(a.page);

      check(longer >= (learned + 250) * 1.5 - 50, `and the wait grows to fit it (${longer} ms)`);
      await dispatchChat(a.page, 'messageReacted', { key: KEY, id: 'p.two', emoji: '' });
    } else {
      const box = await bubble(a.page, 'p.two').locator('[data-text]').boundingBox();

      await a.page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
      check(await reacted(a.page, 'p.two', { mine: '❤️', telling: true }, '❤️'), 'a double-click reacts with ❤️');
      check(await a.page.evaluate(() => window.getSelection().isCollapsed), 'and selects no word');
      await dispatchChat(a.page, 'messageReacted', { key: KEY, id: 'p.two', emoji: '' });
      await bubble(a.page, 'p.two').click({ button: 'right' });
      await shot(a.page, `drawn-${label}-2-menu`);
      await a.page.keyboard.press('Escape');
    }

    // The menu of the newest message, at the bottom, stays in view with its reactions.
    if (phone) {
      await taps(a.page, 'p.three', 1, 0);
    } else {
      await bubble(a.page, 'p.three').click({ button: 'right' });
    }

    await waitFor('menu', 3, async () => await menu(a.page).count() === 1);

    const inView = await menu(a.page).evaluate((element) => {
      const box = element.getBoundingClientRect();

      return box.left >= 0 && box.right <= window.innerWidth;
    });

    check(inView, 'the menu with its reactions fits the screen');
    await menu(a.page).getByRole('group').locator('button').last().click();

    const window = a.page.getByRole('dialog');

    await window.waitFor();
    await waitFor('the grid', 5, async () => await window.locator('section').count() === 9);
    check(
      await window.evaluate(element => element.querySelector('section').parentElement.scrollWidth
        <= element.querySelector('section').parentElement.clientWidth),
      'the grid fits the window',
    );
    check(
      phone === await window.getByRole('textbox').evaluate(input => input !== document.activeElement),
      phone ? 'the search doesn\'t take focus (no keyboard popping up)' : 'the search has focus',
    );
    await shot(a.page, `drawn-${label}-3-more`);
    await window.getByRole('button', { name: arabic ? 'الطعام والشراب' : 'Food and drink' }).click();
    await pause(300);
    await shot(a.page, `drawn-${label}-3-tab`);

    if (arabic) {
      await window.getByRole('textbox').fill('قط');
      await pause(300);
      check((await window.innerText()).includes('🐱'), 'a search in the app\'s language (قط: 🐱)');
      await window.getByRole('textbox').fill('cat');
      await pause(300);
      check((await window.innerText()).includes('🐱'), 'and in English');
      await shot(a.page, `drawn-${label}-3-search`);
    }

    await window.getByRole('textbox').fill('🦄');
    check(
      await reacted(a.page, 'p.three', { mine: '🦄', telling: true }, '🦄'),
      'an emoji typed in the search is picked',
    );
    await shot(a.page, `drawn-${label}-4-chosen`);
  } finally {
    await a.browser.close();
  }
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

if (!process.env.ONLY || process.env.ONLY === 'pair') {
  await pair(chromium, 'Chromium');
  await pair(webkit, 'WebKit');
}

if (!process.env.ONLY || process.env.ONLY === 'drawn') {
  await drawn('iphone', webkit, devices['iPhone 13']);
  await drawn('android', chromium, devices['Pixel 7']);
  await drawn('desktop', chromium, { width: 1280, height: 800 });
  await drawn('arabic', chromium, devices['Pixel 7'], 'ar');
}

finish();
