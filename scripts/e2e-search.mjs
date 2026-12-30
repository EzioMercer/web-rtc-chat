// Searching the messages. In all chats, in Chromium, Firefox and WebKit (file storage, and IndexedDB as in private
// windows): what is typed above the chat list finds contacts by name and messages of every chat by the beginnings of
// their words, ours and theirs, Notes and the archive too, the nearest to what was typed first, then the newest, 50
// at first and more as the list is scrolled; one opens its chat at that message, read with those around it, its
// words lit up, and nothing in the chat is marked as seen by that; what is edited, deleted or comes meanwhile
// changes what is shown; X, Escape. In one chat: the newest found at once, "2 of 3", Enter, Shift+Enter and the
// arrows (in the lower right corner, over no message found), going on after messages were selected, over by Escape
// and by another chat. Going back (a phone's gesture) through all of it, one thing at a time. Typing Chinese: no
// search for the Latin letters before the characters are chosen. A temporary identity. Then the results, the chat
// and the search in it drawn on an iPhone, an Android phone, a computer and in Arabic.
//   npm run e2e -- search [--shots=folder]
import { chromium, devices, firefox, webkit } from 'playwright';
import { addContact } from './lib/addContact.mjs';
import { createIdentity } from './lib/createIdentity.mjs';
import { noFileStorage } from './lib/noFileStorage.mjs';
import { openApp } from './lib/openApp.mjs';
import { pause } from './lib/pause.mjs';
import { run } from './lib/run.mjs';
import { runParts } from './lib/runParts.mjs';
import { saveHistory } from './lib/saveHistory.mjs';
import { shot } from './lib/shot.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { report } from './report.mjs';

const WIDE = { width: 1100, height: 800 };
const DAY = 24 * 60 * 60_000;

const { check, section } = report;

const same = (got, wanted, what) => check(
  JSON.stringify(got) === JSON.stringify(wanted),
  `${what} (${JSON.stringify(got)}, not ${JSON.stringify(wanted)})`,
);

// Messages with times of their own, `ago` ms before now, oldest first: { chat, id, text, mine, unread }.
const write = (page, messages) => run(page, `
  const { clockState } = await import('/web-rtc-chat/src/core/time/clockState.ts');
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
  const kept = { world: clockState.world, tick: clockState.tick };
  const now = Date.now();

  for (const { chat: key, id, text, mine, ago, unread } of a) {
    clockState.world = now - ago;
    clockState.tick = performance.now();

    if (mine) {
      store.dispatch(chat.messageQueued({ key, id, text }));
      store.dispatch(chat.messagesSent({ key, ids: [id] }));
    } else {
      store.dispatch(chat.peerTextReceived({ key, id, text }));
    }

    if (unread) {
      store.dispatch(chat.unreadArrived({ key, id }));
    }
  }

  clockState.world = kept.world;
  clockState.tick = kept.tick;
  await historySaver.flush();
`, messages);

const FILLER = 160;

// Boris with a long chat, the words searched for at its beginning and near its end; Zoe archived; Notes.
const seed = async (page, { long = true } = {}) => {
  await addContact(page, { id: 'boris', name: 'Boris' });
  await addContact(page, { id: 'zoe', name: 'Zoe', archived: true });
  await write(page, [
    { chat: 'boris', id: 'p.first', text: 'Shall we meet by the old bridge?', ago: 90 * DAY },
    ...Array.from({ length: long ? FILLER : 12 }, (_, i) => (
      { chat: 'boris', id: `f${i}`, text: `Filler ${i}`, mine: i % 3 === 0, ago: (80 * DAY) - i * 60_000 })),
    { chat: 'boris', id: 'm1', text: 'The meeting is at 10:30, İstanbul time', mine: true, ago: 3 * DAY },
    { chat: 'zoe', id: 'p.z', text: 'Meeting café tomorrow', ago: 2 * DAY },
    { chat: 'notes', id: 'n1', text: '我们明天见面吧', mine: true, ago: DAY },
    { chat: 'boris', id: 'p.last', text: 'I bought meat', ago: 60_000, unread: true },
    ...(long
      ? Array.from({ length: 30 }, (_, i) => ({ chat: 'boris', id: `p.g${i}`, text: `Later ${i}`, ago: 50_000 - i }))
      : []),
  ]);
};

const field = page => page.getByRole('searchbox', { name: 'Search all chats' });

const results = page => page.getByRole('region', { name: 'Found' });

const rows = page => results(page).getByRole('listitem');

const marked = page => rows(page).evaluateAll(items => items.map(item => (
  [...item.querySelectorAll('mark')].map(mark => mark.textContent).join(' '))));

const texts = page => rows(page).evaluateAll(items => items.map(item => item.querySelector('bdi').textContent));

const search = async (page, typed) => {
  await field(page).fill(typed);
};

const shows = (page, wanted, what) => waitFor(what, 10, async () => (
  JSON.stringify(await texts(page)) === JSON.stringify(wanted)));

const state = (page, source) => run(page, `const s = store.getState(); return ${source};`);

const litIn = page => page.locator('[data-id] [data-text] mark');

// Whether message `id` is drawn whole in view.
const inView = (page, id) => page.evaluate((message) => {
  const element = document.querySelector(`[data-id="${CSS.escape(message)}"]`);
  const box = element?.getBoundingClientRect();
  const frame = element?.closest('[role="region"]').getBoundingClientRect();

  return Boolean(box && box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1);
}, id);

const FOUND = [
  'I bought meat',
  'Meeting café tomorrow',
  'The meeting is at 10:30, İstanbul time',
  'Shall we meet by the old bridge?',
];

const open = async (type, options = {}) => {
  const opened = await openApp(type, type.name(), { device: WIDE, ...options });

  await createIdentity(opened.page);

  return opened;
};

const inAllChats = async (type, options) => {
  section(`in all chats, ${type.name()}`);

  const { browser, page } = await open(type, options);

  await seed(page);
  // Only what a start reads is in memory: the rest is found in the saved data.
  await saveHistory(page);
  await page.reload();
  await field(page).waitFor();

  await search(page, 'me');
  await shows(page, FOUND, 'the beginnings of words, the newest first');
  same(await marked(page), ['me', 'Me', 'me', 'me'], 'only what was typed is lit up');
  check(await page.getByRole('button', { name: 'Add contact' }).count() === 0, 'the results take the list\'s place');

  const row = await rows(page).nth(2).innerText();

  check(row.includes('Boris') && row.includes('You:'), 'whose chat it is, and that we wrote it');

  await search(page, 'tomorrow CAFE');
  await shows(page, [FOUND[1]], 'every word typed, in any order, without its accent');
  same(await marked(page), ['café tomorrow'], 'each of them lit up');
  // The same message is found: only what is lit up in it changes.
  await search(page, 'me tom');
  await waitFor('what was typed of several words only begun lit up', 10, async () => (
    (await marked(page)).join() === 'Me tom'));
  await shows(page, [FOUND[1]], 'still only that message');
  await search(page, 'istanbul');
  await shows(page, [FOUND[2]], 'İstanbul by istanbul');
  await search(page, '10:30');
  await shows(page, [FOUND[2]], 'a time');
  await search(page, '见面');
  await shows(page, ['我们明天见面吧'], 'Chinese in the middle of a text');
  await search(page, 'eeting');
  await results(page).getByText('Nothing found.').waitFor();
  check(true, 'nothing by the middle of a word');

  await search(page, 'bo');
  await results(page).getByRole('button', { name: /^Boris/ }).first().waitFor();
  await shows(page, [FOUND[0]], 'a contact by name, and a message beside it');

  const unread = await state(page, 's.chat.boris.unread');

  await search(page, 'bridge');
  await shows(page, [FOUND[3]], 'an old message');
  await rows(page).first().getByRole('button').click();
  await waitFor('the chat open at the old message', 10, () => inView(page, 'p.first'));
  same(await litIn(page).allTextContents(), ['bridge'], 'its words lit up there');
  await waitFor('not lit any more', 5, async () => await litIn(page).count() === 0);
  same(await state(page, 's.chat.boris.unread'), unread, 'nothing after it counts as seen');
  check(Boolean(unread.from), 'something was unread');
  check(await results(page).isVisible(), 'the results stay beside the chat');

  // What happens to the messages meanwhile.
  await search(page, 'me');
  await shows(page, FOUND, 'found again');
  await run(page, `
    const { editMessage } = await import('/web-rtc-chat/src/store/thunks/chat/editMessage.ts');
    const { deleteMessage } = await import('/web-rtc-chat/src/store/thunks/chat/deleteMessage.ts');
    store.dispatch(editMessage('boris', 'm1', 'The dinner is at 10:30'));
    store.dispatch(deleteMessage('zoe', 'p.z', false));
    store.dispatch(chat.peerTextReceived({ key: 'boris', id: 'p.new', text: 'New melons' }));
  `);
  await shows(page, ['New melons', FOUND[0], FOUND[3]], 'an edit, a deleted one and a new one change what is shown');

  await write(page, [
    { chat: 'notes', id: 'n2', text: 'An old stone bridge', mine: true, ago: 2_000 },
    { chat: 'notes', id: 'n3', text: 'The bridge is old', mine: true, ago: 1_000 },
  ]);
  await search(page, 'old bridge');
  await shows(page, [FOUND[3], 'An old stone bridge', 'The bridge is old'], 'what is nearest first, however old');

  await field(page).press('Escape');
  await page.getByRole('button', { name: 'Add contact' }).waitFor();
  await waitFor('the field empty after Escape', 5, async () => await field(page).inputValue() === '');
  await search(page, 'me');
  await page.getByRole('button', { name: 'End the search' }).click();
  await waitFor('the field empty after X', 5, async () => await field(page).inputValue() === '');
  check(await field(page).evaluate(input => input === document.activeElement), 'and leaves the focus in the field');

  await browser.close();
};

// A search that takes long (here: until it is let go).
const slowly = async (page) => {
  await run(page, `
    const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
    const { search } = data;
    window.searches = [];
    data.search = (typed, scope, limit, signal) => new Promise((resolve) => {
      window.searches.push({ typed, signal, go: () => resolve(search(typed, scope, limit, signal)) });
    });
  `);
  await search(page, 'word');
  await results(page).getByRole('status', { name: 'Searching' }).waitFor();
  same(await rows(page).count(), 0, 'the waiting sign takes the place of what the last one found');
  await search(page, 'plum');
  await waitFor('the next one asked', 5, () => page.evaluate(() => window.searches.at(-1).typed === 'plum'));
  same(
    await page.evaluate(() => window.searches.map(({ typed, signal }) => [typed, signal.aborted])),
    [['word', true], ['plum', false]],
    'the one before it stopped',
  );
  await page.evaluate(() => window.searches.at(-1).go());
  await waitFor('what it found', 10, async () => await rows(page).count() === 50);
};

// More than one page of results, from more messages than are ever loaded.
const many = async () => {
  section('many results');

  const { browser, page } = await open(chromium);

  await addContact(page, { id: 'boris', name: 'Boris' });
  await run(page, `
    const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
    const now = Date.now();
    for (let i = 0; i < 20; i += 1) {
      await data.write([{ type: 1, chat: 'boris', rows: Array.from({ length: 1000 }, (_, j) => {
        const n = i * 1000 + j;
        const at = now - (30_000 - n) * 60_000;
        return { id: 'p.x' + n, pos: n, at, shelves: 0, data: JSON.stringify(
          { kind: 0, id: 'p.x' + n, from: 'peer', at, text: (n % 100 ? 'word ' : 'plum ') + n }) };
      }) }]);
    }
  `);
  await page.reload();
  await field(page).waitFor();
  await search(page, 'plum');
  await waitFor('the first 50 of 200', 10, async () => await rows(page).count() === 50);
  same((await texts(page))[0], 'plum 19900', 'the newest first');

  for (const count of [100, 150, 200]) {
    await rows(page).last().scrollIntoViewIfNeeded();
    await waitFor(`${count} after scrolling to the end`, 10, async () => await rows(page).count() === count);
  }

  same(await texts(page), Array.from({ length: 200 }, (_, i) => `plum ${19_900 - i * 100}`), 'each once, in order');

  const took = await run(page, `
    const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
    const { SearchScope } = await import('/web-rtc-chat/src/core/search/SearchScope.ts');
    const start = performance.now();
    await data.search('w', SearchScope.All, 50, new AbortController().signal);
    return performance.now() - start;
  `);

  // Far from a limit of the machine: it would take as long only if every message were read.
  check(took < 500, `one letter in 20,000 messages takes ${Math.round(took)} ms`);

  // Every message is read for this one: all have both, the other way round or only begun.
  const order = await run(page, `
    const { data } = await import('/web-rtc-chat/src/core/storage/data.ts');
    const { SearchScope } = await import('/web-rtc-chat/src/core/search/SearchScope.ts');
    const typing = new AbortController();
    const order = [];
    const searching = data.search('w 1', SearchScope.All, 50, typing.signal)
      .then(found => order.push('found ' + found.length));
    await data.messageCount('boris');
    order.push('counted');
    typing.abort();
    await searching;
    return order;
  `);

  same(order, ['counted', 'found 0'], 'a long search lets others go first, and stops when another begins');
  await slowly(page);
  await browser.close();
};

const place = page => page.getByRole('search').getByRole('status').last();

const placeIs = (page, wanted) => waitFor(`"${wanted}"`, 10, async () => (
  (await place(page).innerText()).trim() === wanted));

const arrows = page => page.getByRole('group', { name: 'Search this chat' });

// The arrows are where a right thumb is: in the lower right corner of the messages, message `id` not under them.
const arrowsReachable = async (page, id) => {
  const box = await arrows(page).boundingBox();
  const list = await page.getByRole('main').getByRole('region').first().boundingBox();
  const bubble = await page.locator(`[data-id="${id}"]`).boundingBox();

  check(
    list.x + list.width - box.x - box.width < 40 && list.y + list.height - box.y - box.height < 40,
    `the arrows are in the lower right corner (${JSON.stringify(box)} in ${JSON.stringify(list)})`,
  );
  check(
    bubble.y + bubble.height <= box.y || bubble.x + bubble.width <= box.x,
    `the message found isn't under them (${JSON.stringify(bubble)})`,
  );
};

const inOneChat = async (type) => {
  section(`in one chat, ${type.name()}`);

  const { browser, page } = await open(type);

  await seed(page);
  await saveHistory(page);
  await page.reload();
  await page.getByRole('button', { name: /^Boris/ }).first().click();
  await page.getByRole('button', { name: 'Search this chat' }).click();

  const input = page.getByRole('searchbox', { name: 'Search this chat' });

  check(await input.evaluate(element => element === document.activeElement), 'the focus is in the field');
  await input.fill('mee');
  await placeIs(page, '1 of 2');
  await waitFor('the newest one in view', 10, () => inView(page, 'm1'));
  same(await litIn(page).allTextContents(), ['mee'], 'what was typed lit up in it');
  // Longer than a message gone to otherwise stands out.
  await pause(1700);
  same(await litIn(page).allTextContents(), ['mee'], 'it stays lit while searching');

  await input.press('Enter');
  await placeIs(page, '2 of 2');
  await waitFor('the oldest one in view', 10, () => inView(page, 'p.first'));
  check(await page.getByRole('button', { name: 'Older message' }).isDisabled(), 'none is older');
  await input.press('Shift+Enter');
  await placeIs(page, '1 of 2');
  await waitFor('back at the newest', 10, () => inView(page, 'm1'));
  await page.getByRole('button', { name: 'Older message' }).click();
  await placeIs(page, '2 of 2');
  await page.getByRole('button', { name: 'Newer message' }).click();
  await placeIs(page, '1 of 2');

  // Selecting messages takes the bar's place, and the search goes on after it.
  await waitFor('the newest again', 10, () => inView(page, 'm1'));
  await run(page, `store.dispatch(ui.pickToggled({ key: 'boris', id: 'm1' }));`);
  await waitFor('the search is behind the selection', 5, async () => !await input.isVisible());
  await run(page, `store.dispatch(ui.pickEnded());`);
  await input.waitFor();
  same(await input.inputValue(), 'mee', 'and there again after it');

  // The last message of the chat, on the side the arrows are on.
  await write(page, [{ chat: 'boris', id: 'mlast', text: 'Meet me here, at the very end', mine: true, ago: 0 }]);
  await placeIs(page, '2 of 3');
  await page.getByRole('button', { name: 'Newer message' }).click();
  await placeIs(page, '1 of 3');
  await waitFor('the last one in view', 10, () => inView(page, 'mlast'));
  await arrowsReachable(page, 'mlast');

  await input.fill('zebra');
  await placeIs(page, 'Nothing found.');
  same(await arrows(page).count(), 0, 'no arrows when nothing is found');
  same(await litIn(page).count(), 0, 'nothing lit when nothing is found');
  await input.fill('meat');
  await placeIs(page, '1 of 1');
  await input.press('Escape');
  await page.getByRole('button', { name: 'Search this chat' }).waitFor();
  same(await litIn(page).count(), 0, 'nothing lit once it is over');

  await page.getByRole('button', { name: 'Search this chat' }).click();
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Search this chat' }).waitFor();
  check(true, 'over once another chat is opened');
  await browser.close();
};

// Going back closes the last thing opened, whatever was opened and closed before it, and leaves no dead steps.
const goingBack = async (type) => {
  section(`going back, ${type.name()}`);

  const { browser, page } = await open(type, { device: { width: 390, height: 760 } });

  await seed(page, { long: false });

  const steps = () => state(page, '({ chat: s.ui.selected, search: s.ui.search, find: s.ui.finding, '
    + 'pick: s.ui.picking?.ids.length ?? 0, archive: s.ui.archiveOpen })');

  const NONE = { chat: null, search: '', find: null, pick: 0, archive: false };

  const back = async (wanted, what) => {
    await page.goBack({ waitUntil: 'commit' }).catch(() => undefined);
    await waitFor(what, 5, async () => JSON.stringify(await steps()) === JSON.stringify({ ...NONE, ...wanted }));
  };

  const depth = () => page.evaluate(() => window.history.state?.depth ?? 0);

  await search(page, 'me');
  await shows(page, FOUND, 'found');
  await rows(page).nth(2).getByRole('button').click();
  await waitFor('the chat open', 5, () => inView(page, 'm1'));
  // On a phone what isn't a call is in the header's menu.
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Search this chat' }).click();
  await page.getByRole('searchbox', { name: 'Search this chat' }).fill('mee');
  await placeIs(page, '1 of 2');
  await run(page, `store.dispatch(ui.pickToggled({ key: 'boris', id: 'm1' }));`);
  await waitFor('four steps', 5, async () => await depth() === 4);

  await back({ chat: 'boris', search: 'me', find: 'boris' }, 'the selection goes first');
  await back({ chat: 'boris', search: 'me' }, 'then the search in the chat');
  await back({ search: 'me' }, 'then the chat, back to what was found');
  await shows(page, FOUND, 'what was found is still there');
  await back({}, 'then the search');

  // One closed from under another, by the app.
  await search(page, 'me');
  await waitFor('one step', 5, async () => await depth() === 1);
  await shows(page, FOUND, 'found');
  await rows(page).first().getByRole('button').click();
  await waitFor('two steps', 5, async () => await depth() === 2);
  await run(page, `store.dispatch(ui.searchChanged(''));`);
  await waitFor('one step less', 5, async () => await depth() === 1);
  await back({}, 'one step back is enough');
  same(await depth(), 0, 'none is left');

  // The archive, a chat in it, closed by the button on the screen.
  await page.getByRole('button', { name: /^Archived/ }).click();
  await page.getByRole('button', { name: /^Zoe/ }).first().click();
  await waitFor('two steps', 5, async () => await depth() === 2);
  await page.getByRole('button', { name: 'Back to contacts' }).click();
  await waitFor('one step', 5, async () => await depth() === 1);
  await back({}, 'the archive closes');
  await browser.close();
};

// What a Chinese keyboard does: the sound in Latin letters first, then the characters.
const typingChinese = async () => {
  section('typing Chinese');

  const { browser, page } = await open(chromium);

  await seed(page, { long: false });
  await field(page).click();

  const keyboard = await page.context().newCDPSession(page);

  await keyboard.send('Input.imeSetComposition', { text: 'me', selectionStart: 2, selectionEnd: 2 });
  await pause(500);
  same(await state(page, 's.ui.search'), '', 'no search for the sound');
  same(await field(page).inputValue(), 'me', 'which shows in the field');
  await keyboard.send('Input.insertText', { text: '明天' });
  await shows(page, ['我们明天见面吧'], 'the characters are searched for once chosen');
  await browser.close();
};

const temporary = async () => {
  section('a temporary identity');

  const { browser, page } = await openApp(chromium, 'temporary', { device: WIDE });

  await createIdentity(page, { protection: 'Temporary' });
  await seed(page);
  await search(page, 'me');
  await shows(page, FOUND, 'found in memory');
  await browser.close();
};

const drawn = async (name, options, arabic = false) => {
  section(`drawn, ${name}`);

  const { browser, page } = await openApp(chromium, name, options);
  const phone = (page.viewportSize()?.width ?? 0) < 700;

  await createIdentity(page, { arabic });
  await seed(page, { long: false });
  await shot(page, `${name}-list`);

  const all = page.getByRole('searchbox').first();

  const inWidth = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  await all.fill(arabic ? '明' : 'me');
  await page.locator('mark').first().waitFor();
  check(await inWidth(), 'the results fit in the width');
  await shot(page, `${name}-results`);
  await page.getByRole('listitem').first().getByRole('button').click();
  await litIn(page).first().waitFor();
  await shot(page, `${name}-opened`);
  await run(page, `store.dispatch(ui.findStarted(store.getState().ui.selected));`);

  const find = page.getByRole('searchbox').last();

  await find.fill(arabic ? '明' : 'me');
  await litIn(page).first().waitFor();
  check(await inWidth(), 'the search in the chat fits in the width');
  check((await find.boundingBox()).width > 100, 'its field has room for a word');
  await shot(page, `${name}-find`);
  await run(page, `store.dispatch(ui.findEnded());`);

  if (phone && !arabic) {
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Safety code' }).waitFor();
    await shot(page, `${name}-menu`);
  }

  await browser.close();
};

await runParts({
  'all chromium': () => inAllChats(chromium),
  'all firefox': () => inAllChats(firefox),
  'all webkit': () => inAllChats(webkit),
  'all chromium indexeddb': () => inAllChats(chromium, { ready: noFileStorage }),
  'many': many,
  'one chromium': () => inOneChat(chromium),
  'one firefox': () => inOneChat(firefox),
  'one webkit': () => inOneChat(webkit),
  'back chromium': () => goingBack(chromium),
  'back firefox': () => goingBack(firefox),
  'back webkit': () => goingBack(webkit),
  'typing chinese': typingChinese,
  'temporary': temporary,
  'drawn iphone': () => drawn('iphone', { device: devices['iPhone 15'] }),
  'drawn android': () => drawn('android', { device: devices['Galaxy S24'] ?? devices['Galaxy S9+'] }),
  'drawn computer': () => drawn('computer', { device: WIDE, deviceScaleFactor: 2, colorScheme: 'dark' }),
  'drawn arabic': () => drawn('arabic', { device: devices['Pixel 7'], locale: 'ar' }, true),
});
