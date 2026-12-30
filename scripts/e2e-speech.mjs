// The texts of voice and round video messages, with a made-up engine that knows each sound by its length (the real one:
// e2e-speech-model). "works" (Chromium, Firefox, WebKit), in Notes: nothing is asked of Hugging Face before the user
// agrees; then the text of the message asked for, and the others by themselves, newest first; a language that isn't
// here offered on a tap; the language changed, the old text staying until the new one is there; a text removed (it
// stays away) and shown again; kept after a reload; deleted, all of them. "words": the word being said, a click on one,
// words selected and the sound going there and back. "pair": a reply to a part of a voice message, for one who has its
// text and one who hasn't. "keyboard": all of it without a mouse. "search": what is said found, its time, the choice of
// what is searched. "settings": what is written out by itself, progress, pause, languages. "trouble": offline, a
// damaged file, a stopped download, silence. "drawn": all of it on a computer, two phones and in Arabic, with
// screenshots. npm run e2e -- speech [--shots=folder]
import { chromium, devices, firefox, webkit } from 'playwright';
import { addContact } from './lib/addContact.mjs';
import { connect } from './lib/connect.mjs';
import { fakeSpeech } from './lib/fakeSpeech.mjs';
import { makeFilm } from './lib/makeFilm.mjs';
import { makeWav } from './lib/makeWav.mjs';
import { messages } from './lib/messages.mjs';
import { newUser } from './lib/newUser.mjs';
import { pause } from './lib/pause.mjs';
import { run } from './lib/run.mjs';
import { runParts } from './lib/runParts.mjs';
import { saveHistory } from './lib/saveHistory.mjs';
import { sendNotes } from './lib/sendNotes.mjs';
import { setLanguage } from './lib/setLanguage.mjs';
import { shot } from './lib/shot.mjs';
import { SHOTS } from './lib/shots.mjs';
import { soon } from './lib/soon.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { report } from './report.mjs';

const WIDE = { width: 1000, height: 760 };

// By their length in seconds.
const SOUNDS = {
  4: { language: 'en', words: 'Let us meet at seven near the old station.' },
  6: { language: 'az', words: 'Sabah saat on birdə görüşək.' },
  8: { language: 'uk', words: 'Зустрінемось завтра о сьомій.', as: { ru: 'Встретимся завтра в семь.' } },
  10: { language: 'en', words: 'I will bring the tickets and something warm to drink, so do not be late this time.' },
  12: { language: 'ka', words: 'გამარჯობა' },
};
const [MEET, SABAH, UKRAINE, TICKETS] = [4, 6, 8, 10].map(seconds => SOUNDS[seconds].words);
const HELPERS = ['silero_vad.onnx.gz', 'tinylid.bin.gz'];

const { check, section } = report;

const same = (got, wanted, what) => {
  const [is, asked] = [got, wanted].map(value => JSON.stringify(value));

  check(is === asked, `${what}: ${is}${is === asked ? '' : ` (${asked})`}`);
};

// `hertz`: another recording as long (the same bytes are the same content, with the same text).
const voice = (seconds, name = `v${seconds}.wav`, hertz = 220) => ({ ...makeWav(name, { seconds, hertz }), seconds });

const start = async (type, { device = WIDE, pace, sounds = SOUNDS, ...options } = {}) => {
  let site;

  const user = await newUser(type, type.name(), {
    device,
    locale: 'en-GB',
    deviceScaleFactor: SHOTS ? 2 : 1,
    // With one, WebKit asks the real Hugging Face, past the made-up one.
    serviceWorkers: 'block',
    ready: async (context) => {
      site = await fakeSpeech(context, sounds, { pace });
    },
    ...options,
  });

  // What doesn't come by then won't.
  user.page.setDefaultTimeout(10_000);

  return { ...user, site };
};

const openNotes = page => page.getByRole('button', { name: /^Notes/ }).first().click();

// The message with the recording of so many seconds.
const idOf = async (page, seconds, name = `v${seconds}.wav`) => (await messages(page, 'notes'))
  .find(message => message.name === name)?.id;

const bubble = async (page, seconds, name) => page.locator(`[data-id="${await idOf(page, seconds, name)}"]`);

const textOf = message => message.locator('[data-text]').first().innerText({ timeout: 200 }).catch(() => null);

const says = (message, words, seconds = 10) => soon(async () => await textOf(message) === words, seconds * 1000);

const showText = message => message.getByRole('button', { name: 'Show text' });

// Where its sound is, in seconds.
const at = message => message.locator('audio, video').evaluate(media => media.currentTime);

// The words of a message that are lit up.
const litWords = async message => (await message.locator('mark').allInnerTexts()).join('');

const near = (message, seconds, within = 0.2) => (
  soon(async () => Math.abs(await at(message) - seconds) <= within, 3000)
);

const isPlaying = message => message.locator('audio, video').evaluate(media => !media.paused && !media.muted);

const agree = page => page.getByRole('alertdialog').getByRole('button', { name: 'Download' }).click();

const pickFromMenu = async (page, message, item) => {
  await message.click({ button: 'right', position: { x: 8, y: 8 } });
  await page.getByRole('menuitem', { name: item, exact: true }).click();
};

// Selects `words` of a message's text, as the mouse or a finger would. `more`: other words too, as Ctrl does in
// Firefox.
const select = (message, ...all) => message.locator('[data-text]').evaluate((text, chosen) => {
  const node = text.firstChild;

  document.getSelection().removeAllRanges();
  chosen.forEach((words) => {
    const range = document.createRange();
    const from = node.data.indexOf(words);

    range.setStart(node, from);
    range.setEnd(node, from + words.length);
    document.getSelection().addRange(range);
  });
}, all);

const unselect = page => page.evaluate(() => document.getSelection().removeAllRanges());

const marks = message => message.locator('[class*="_mark_"][style]').count();

const works = async (type) => {
  section(`${type.name()}: the first text`);

  const { browser, page, site } = await start(type);

  await openNotes(page);
  await sendNotes(page, 'notes', [voice(6), voice(8), voice(10), voice(4)]);

  const [meet, sabah, ukraine, tickets] = await Promise.all([4, 6, 8, 10].map(seconds => bubble(page, seconds)));

  await showText(meet).waitFor();
  await pause(1500);
  same(site.asked, [], 'nothing is asked of Hugging Face by itself');
  await showText(meet).click();

  const question = page.getByRole('alertdialog');

  await question.waitFor();
  check((await question.innerText()).includes('Hugging Face, which sees your IP address'), 'says who sees what');
  await question.getByRole('button', { name: 'Cancel' }).click();
  await question.waitFor({ state: 'detached' });
  same(site.asked, [], 'nothing is asked before the user agrees');
  check(await textOf(meet) === null, 'and nothing is written');

  await showText(meet).click();
  await agree(page);
  check(await says(meet, MEET), 'the message asked for has its text');
  same(site.asked, ['models', ...HELPERS, 'en-ru-uk.tzf.gz'], 'only what it needs was downloaded');
  check(await says(tickets, TICKETS), 'the others are written by themselves');
  check(await says(ukraine, UKRAINE), 'also in another language that came with it');
  check(await showText(sabah).isVisible(), 'one in a language that isn\'t here only has its button');
  check(await showText(meet).count() === 0, 'one with a text has none');

  section(`${type.name()}: a language that isn't here`);
  await showText(sabah).click();
  await sabah.getByText('This sounds like Azerbaijani').waitFor();
  check(site.asked.length === 4, 'nothing is downloaded by asking');
  await sabah.getByRole('button', { name: /^Download \(/ }).click();
  check(await says(sabah, SABAH), 'written once it is downloaded');
  same(site.asked.slice(4), ['tr-az.tzf.gz'], 'that language alone was');

  section(`${type.name()}: the language changed`);
  await ukraine.getByRole('button', { name: /^Ukrainian/ }).click();

  const list = page.getByRole('dialog', { name: 'Language of this message' });

  await list.waitFor();
  await list.getByRole('button', { name: /^Russian/ }).click();
  await list.waitFor({ state: 'detached' });
  check(await says(ukraine, SOUNDS[8].as.ru), 'written again in it');
  check(await ukraine.getByRole('button', { name: /^Russian/ }).isVisible(), 'and says so');

  section(`${type.name()}: a text removed`);
  await pickFromMenu(page, tickets, 'Remove text');
  await showText(tickets).waitFor();
  check(await textOf(tickets) === null, 'the text is gone');
  // Something new is written, the removed one isn't.
  await sendNotes(page, 'notes', [voice(4, 'again.wav', 330)]);
  check(await says(await bubble(page, 4, 'again.wav'), MEET), 'a new message is written by itself');
  await pause(300);
  check(await textOf(tickets) === null, 'a removed text doesn\'t come back by itself');

  section(`${type.name()}: after a reload`);
  await saveHistory(page);

  const before = site.asked.length;

  await page.reload();
  await openNotes(page);
  check(await says(meet, MEET), 'the texts are still there');
  check(await says(ukraine, SOUNDS[8].as.ru), 'in the language chosen');
  check(await textOf(tickets) === null, 'the removed one isn\'t');
  await sendNotes(page, 'notes', [voice(10, 'later.wav', 330)]);
  check(await says(await bubble(page, 10, 'later.wav'), TICKETS), 'and the writing goes on by itself');
  same(site.asked.slice(before), [], 'nothing is asked again');
  await showText(tickets).click();
  check(await says(tickets, TICKETS), 'a removed one is written again when asked');

  section(`${type.name()}: forwarded`);
  await addContact(page, { id: 'friend', name: 'Leyla' });
  await pickFromMenu(page, meet, 'Forward');
  await page.getByRole('dialog').getByRole('checkbox', { name: /Leyla/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^(Send|Forward)/ }).click();
  await page.getByRole('button', { name: /^Leyla/ }).first().click();

  const forwarded = page.locator('[data-id]').filter({ has: page.getByRole('slider') }).last();

  check(await says(forwarded, MEET), 'a forwarded one has its text at once');

  section(`${type.name()}: all deleted`);
  await openNotes(page);
  await says(meet, MEET);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: /^Voice to text/ }).click();
  await page.getByRole('button', { name: 'Delete all texts' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  check(await page.getByRole('radio', { name: /^Off/ }).isChecked(), 'nothing is written by itself then');
  await page.keyboard.press('Escape');
  await showText(meet).waitFor();
  await pause(1300);
  check(await page.locator('[data-id] [data-text]').count() === 0, 'no text is left');
  await browser.close();
};

const words = async (type) => {
  section(`${type.name()}: words and sound`);

  const { browser, page } = await start(type);

  await openNotes(page);
  await sendNotes(page, 'notes', [voice(4), voice(10)]);

  const [meet, tickets] = await Promise.all([4, 10].map(seconds => bubble(page, seconds)));

  await showText(tickets).click();
  await agree(page);
  await says(meet, MEET);
  await says(tickets, TICKETS);

  const place = words => tickets.locator('[data-text]').evaluate((text, chosen) => {
    const range = document.createRange();
    const from = text.firstChild.data.indexOf(chosen);

    range.setStart(text.firstChild, from);
    range.setEnd(text.firstChild, from + chosen.length);

    const { left, top, width, height } = range.getBoundingClientRect();

    return { x: left + width / 2, y: top + height / 2 };
  }, words);

  // 17 words over 9 seconds, from the first half on: "warm" is the 8th, "the" the 4th.
  const when = index => 0.5 + index * 9 / 17;

  const warm = await place('warm');

  await page.mouse.click(warm.x, warm.y);
  check(await near(tickets, when(7)), `a click on a word goes there: ${await at(tickets)}`);
  check(!await isPlaying(tickets), 'without playing');
  await tickets.getByRole('button', { name: /^Play/ }).click();
  await soon(() => isPlaying(tickets));
  check(
    await soon(async () => await tickets.locator('[class*="_said_"]').count() > 0),
    'the word being said is lit up',
  );
  check(await at(tickets) >= when(7) - 0.2, 'it plays from there');

  // Selecting while it plays only shows where the words are.
  await select(tickets, 'bring the');
  check(await soon(async () => await marks(tickets) === 1), 'words selected stand out in the sound');
  check(await at(tickets) >= when(7) - 0.2, 'one playing isn\'t moved by that');
  await tickets.getByRole('button', { name: /^Pause/ }).click();
  await unselect(page);
  check(await soon(async () => await marks(tickets) === 0), 'and no longer when they aren\'t');

  const stopped = await at(tickets);

  await select(tickets, 'the tickets and');
  check(await near(tickets, when(3)), `the sound goes to the first of them: ${await at(tickets)}`);
  check(!await isPlaying(tickets), 'without playing');
  await unselect(page);
  check(await near(tickets, stopped, 0.05), `and back when they aren't selected any more: ${await at(tickets)}`);

  await select(tickets, 'something warm');
  await near(tickets, when(6));
  await tickets.getByRole('button', { name: /^Play/ }).click();
  await soon(() => isPlaying(tickets));
  await unselect(page);
  await pause(300);
  check(await at(tickets) >= when(6), 'played since, it stays');
  await tickets.getByRole('button', { name: /^Pause/ }).click();

  if (type === firefox) {
    await select(tickets, 'I will', 'warm to');
    check(await soon(async () => await marks(tickets) === 2), 'two places selected both stand out');
    check(await near(tickets, when(0)), 'the sound goes to the first');
    check(await page.getByRole('button', { name: 'Reply to selected words' }).count() === 0, 'no reply to two places');
    await unselect(page);
  }

  // From one message to another: nothing moves. (First back from the words selected before.)
  await pause(300);

  const were = [await at(meet), await at(tickets)];

  await page.evaluate(() => {
    const [first, second] = [...document.querySelectorAll('[data-id] [data-text]')];
    const range = document.createRange();

    range.setStart(first.firstChild, 5);
    range.setEnd(second.firstChild, 9);
    document.getSelection().removeAllRanges();
    document.getSelection().addRange(range);
  });
  await pause(300);
  same(
    [await at(meet), await at(tickets), await marks(meet) + await marks(tickets)],
    [...were, 0],
    'words of two messages move nothing',
  );
  await unselect(page);
  await browser.close();
};

const theirNote = page => run(page, `
  const { chatOf } = await import('/web-rtc-chat/src/core/chat/chatOf.ts');
  return chatOf(store.getState().chat, 'manual').messages.find(m => m.note)?.id ?? null;
`);

const pair = async () => {
  section('a reply to a part');

  const a = await start(chromium);
  const b = await start(chromium);

  await connect(a.page, b.page);
  await addContact(a.page, { id: 'manual', name: 'Rashad' });
  await addContact(b.page, { id: 'manual', name: 'Leyla' });
  await sendNotes(b.page, 'manual', [voice(10)]);
  await waitFor('the voice message', 15, async () => await theirNote(a.page) !== null);

  const [here, there] = await Promise.all([a, b].map(async ({ page }) => page.locator(
    `[data-id="${await theirNote(page)}"]`,
  )));

  await showText(here).click();
  await agree(a.page);
  await says(here, TICKETS);
  await select(here, 'the tickets');
  await a.page.getByRole('button', { name: 'Reply to selected words' }).click();

  const bar = a.page.locator('form').locator('..');

  check(/0:02–0:03[\s\S]*the tickets/.test(await bar.innerText()), 'the bar says when and what');
  await a.page.locator('form textarea').fill('Which ones?');
  await a.page.keyboard.press('Enter');
  await b.page.getByText('Which ones?').waitFor();

  const answer = page => page.locator('[data-id]').filter({ hasText: 'Which ones?' });

  const quote = page => answer(page).getByRole('button', { name: /0:02–0:03/ });

  const sent = (await messages(b.page)).find(({ text }) => text === 'Which ones?');

  same(Object.keys(sent.part ?? {}).sort(), ['from', 'to'], 'only the time was sent');
  check((await quote(a.page).innerText()).includes('the tickets'), 'here the quote has the words');
  check(!(await quote(b.page).innerText()).includes('tickets'), 'there, without a text, only the time');
  await shot(a.page, 'pair-with-text');
  await shot(b.page, 'pair-without-text');

  await quote(b.page).click();
  check(await soon(async () => await marks(there) === 1), 'a tap lights the part up in the sound');
  check(await near(there, 2.1, 0.3), `and the sound waits there: ${await at(there)}`);
  check(!await isPlaying(there), 'without playing');
  await shot(b.page, 'pair-gone-to');
  await quote(a.page).click();
  check(await soon(async () => await litWords(here) === 'the tickets'), 'with a text its words are lit up too');
  await shot(a.page, 'pair-gone-to-words');
  check(await soon(async () => await marks(here) === 0, 6000), 'the light goes by itself');
  check(await near(here, 2.1, 0.3), 'the sound stays there');

  // They write it out in their own way: the quote says it as they have it.
  await showText(there).click();
  await agree(b.page);
  await says(there, TICKETS);
  check(await soon(async () => (await quote(b.page).innerText()).includes('the tickets')), 'then it has the words too');

  await select(here, TICKETS);
  await a.page.getByRole('button', { name: 'Reply to selected words' }).click();
  check(!/\d:\d\d–/.test(await bar.innerText()), 'all of it selected is a reply to the whole message');
  await a.browser.close();
  await b.browser.close();
};

const search = async () => {
  section('search');

  const { browser, page } = await start(chromium);

  await openNotes(page);
  await page.locator('form textarea').fill('Tickets are on the table');
  await page.keyboard.press('Enter');
  await sendNotes(page, 'notes', [voice(6), voice(4), voice(10)]);

  const field = page.getByRole('searchbox', { name: 'Search all chats' });
  const results = page.getByRole('region', { name: 'Found' });
  const scope = results.getByRole('radiogroup', { name: 'Search in' });

  const rows = () => results.getByRole('listitem').allInnerTexts()
    .then(texts => texts.map(text => text.replace(/\s+/g, ' ')));

  // Whether one is found, with these words.
  const only = async (words) => {
    const found = await rows();

    return found.length === 1 && found[0].includes(words);
  };

  await field.fill('ticket');
  check(await soon(async () => (await rows()).length === 1), 'only the written one is found at first');
  check(await scope.count() === 0, 'nothing to choose while no voice message has a text');
  await field.fill('');

  const tickets = await bubble(page, 10);

  await showText(tickets).click();
  await agree(page);
  await says(tickets, TICKETS);
  await says(await bubble(page, 4), MEET);
  await field.fill('ticket');
  check(await soon(async () => (await rows()).length === 2), 'what is said is found too');
  check((await rows()).some(row => /0:02 .*I will bring the tickets/.test(row)), `with its time: ${await rows()}`);
  check(
    await results.getByText('Voice messages without a text yet: 1').isVisible(),
    'how many can\'t be found is said',
  );
  await shot(page, 'search');
  await scope.getByRole('radio', { name: 'Text' }).click();
  check(await soon(() => only('on the table')), 'only what is written');
  check(await results.getByText('Voice messages without a text yet').count() === 0, 'which none of those is about');
  await scope.getByRole('radio', { name: 'Voice' }).click();
  check(await soon(() => only('I will bring')), 'only what is said');
  await shot(page, 'search-voice');
  await results.getByRole('listitem').getByRole('button').click();
  check(await soon(async () => await litWords(tickets) === 'ticket'), 'the word found is lit up');
  check(await near(tickets, 0.5 + 4 * 9 / 17), `the sound waits there: ${await at(tickets)}`);
  check(!await isPlaying(tickets), 'without playing');
  await shot(page, 'search-opened');
  await field.fill('');
  await field.fill('ticket');
  check(await soon(async () => (await rows()).length === 2), 'each search starts with all');
  await browser.close();
};

const closeWindows = page => soon(async () => {
  await page.keyboard.press('Escape');

  return await page.getByRole('dialog').count() === 0;
});

const openSettings = async (page) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: /^Voice to text/ }).click();

  return page.getByRole('dialog', { name: 'Voice to text' });
};

const settings = async () => {
  section('settings');

  const { browser, page, site } = await start(chromium, { pace: 150 });
  const film = await makeFilm('round.mp4', { width: 240, height: 240, seconds: 4 });

  await openNotes(page);

  let dialog = await openSettings(page);

  await dialog.getByRole('button', { name: 'Add a language' }).waitFor();
  same(site.asked, [], 'opened before anything is wanted, it asks nothing');
  await dialog.getByRole('radio', { name: /^Voice messages only/ }).check();
  await closeWindows(page);
  await sendNotes(page, 'notes', [voice(6), { ...film, seconds: 4, video: true }, voice(8), voice(4), voice(10)]);

  const tickets = await bubble(page, 10);
  const round = await bubble(page, 4, 'round.mp4');

  await showText(tickets).click();
  await agree(page);
  await says(tickets, TICKETS);
  dialog = await openSettings(page);

  const progress = dialog.getByRole('progressbar');

  const done = async () => (
    `${await progress.getAttribute('aria-valuenow')}/${await progress.getAttribute('aria-valuemax')}`
  );

  await dialog.getByRole('button', { name: 'Pause' }).click();

  const paused = await done();

  await shot(page, 'settings-paused');
  await pause(700);

  const later = await done();

  check(Number(later.split('/')[0]) <= Number(paused.split('/')[0]) + 1, `paused, only what was begun ends: ${later}`);
  await dialog.getByRole('button', { name: 'Continue' }).click();
  check(await soon(async () => await done() === '3/4'), `then it goes on, of the voice messages only: ${await done()}`);
  await dialog.getByText('Waiting for this language: Azerbaijani (1)').waitFor();
  check(await textOf(round) === null, 'a round video isn\'t written when only voice messages are');
  await shot(page, 'settings-missing');
  await dialog.getByRole('radio', { name: /^Voice and video messages/ }).check();
  check(await soon(async () => await done() === '4/5'), `now it is: ${await done()}`);
  await dialog.getByRole('button', { name: /^Download \(/ }).click();
  check(await soon(async () => await done() === '5/5'), `with the language downloaded all are: ${await done()}`);

  await dialog.getByRole('button', { name: 'Add a language' }).click();

  const list = page.getByRole('dialog', { name: 'Add a language' });

  await list.waitFor();
  await shot(page, 'settings-languages');
  check(await list.getByRole('button', { name: /^English/ }).count() === 0, 'what is here isn\'t offered');
  await list.getByRole('textbox').fill('germ');
  await list.getByRole('button', { name: /^German/ }).click();
  await dialog.getByRole('button', { name: /^(Delete|Remove).*German/ }).waitFor();
  check(site.asked.at(-1) === 'fr-de.tzf.gz', 'a language is added');
  await dialog.getByRole('button', { name: /^(Delete|Remove).*German/ }).click();
  check(await soon(async () => await dialog.getByText('German').count() === 0), 'and deleted');
  await shot(page, 'settings');
  await browser.close();
};

const trouble = async () => {
  section('what goes wrong');

  const { browser, page, site } = await start(chromium, { pace: 50 });

  await openNotes(page);
  await sendNotes(page, 'notes', [voice(12), voice(3), voice(10)]);

  const [georgian, silent, tickets] = await Promise.all([12, 3, 10].map(seconds => bubble(page, seconds)));

  site.down = true;
  await showText(tickets).click();
  await agree(page);
  await tickets.getByText('The languages can\'t be downloaded now. Try again later.').waitFor();
  await shot(page, 'trouble-down');
  site.down = false;
  site.broken = true;
  await tickets.getByRole('button', { name: 'Try again' }).click();
  await agree(page);
  await tickets.getByText('The download arrived damaged. Try again.').waitFor();
  site.broken = false;

  let go;

  site.hold = new Promise((resolve) => {
    go = resolve;
  });
  await tickets.getByRole('button', { name: 'Try again' }).click();
  await agree(page);
  await tickets.getByText('Downloading… 0%').waitFor();
  await shot(page, 'trouble-downloading');
  await tickets.getByRole('button', { name: 'Stop' }).click();
  await showText(tickets).waitFor();
  check(await tickets.getByText('Downloading').count() === 0, 'a download can be stopped');
  go();
  site.hold = null;
  await showText(tickets).click();
  await agree(page);
  await tickets.getByText(/^Writing out… \d+%/).waitFor();
  await shot(page, 'trouble-writing');
  check(await says(tickets, TICKETS), 'and it comes when asked again');

  await showText(silent).waitFor({ state: 'detached' });
  await silent.getByText('No words heard.').waitFor();
  check(await textOf(silent) === null, 'where nobody speaks it says so');
  await showText(georgian).click();
  await georgian.getByText('This sounds like Georgian. It can\'t be written out yet.').waitFor();
  await georgian.getByRole('button', { name: 'Another language' }).click();
  await page.getByRole('dialog', { name: 'Language of this message' }).waitFor();
  await page.keyboard.press('Escape');
  await shot(page, 'trouble-others');
  await browser.close();
};

const drawn = async (name, { language, ...options }) => {
  section(`drawn: ${name}`);

  const { browser, page } = await start(name === 'iphone' ? webkit : chromium, options);
  const film = await makeFilm('round.mp4', { width: 320, height: 320, seconds: 4 });

  if (language) {
    await setLanguage(page, language);
  }

  await run(page, 'store.dispatch(ui.conversationSelected("notes"));');
  await sendNotes(page, 'notes', [voice(6), voice(8), { ...film, seconds: 4, video: true }, voice(10)]);

  const tickets = await bubble(page, 10);

  await shot(page, `${name}-before`);
  // Whatever the language: the last button beside its sound.
  await tickets.locator('audio').locator('..').getByRole('button').last().click();
  await page.getByRole('alertdialog').waitFor();
  await shot(page, `${name}-question`);
  await page.getByRole('alertdialog').getByRole('button').last().click();
  check(await says(tickets, TICKETS), 'the text shows');
  check(await says(await bubble(page, 4, 'round.mp4'), MEET), 'a round video\'s too');
  check(await says(await bubble(page, 8), UKRAINE), 'another\'s');
  await shot(page, `${name}-texts`);

  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  check(wide <= 0, 'nothing is wider than the screen');
  await select(tickets, 'something warm');
  await soon(async () => await marks(tickets) === 1);
  await shot(page, `${name}-selected`);
  await page.locator('form').getByRole('button').first().waitFor();
  await unselect(page);
  await browser.close();
};

// All of it without a mouse.
const keyboard = async (type) => {
  section(`${type.name()}: by keyboard`);

  const { browser, page } = await start(type);

  await openNotes(page);
  await sendNotes(page, 'notes', [voice(10)]);

  const tickets = await bubble(page, 10);

  // Safari's Tab stops at text fields only; its own key for everything is Option+Tab.
  const next = () => page.keyboard.press(type === webkit ? 'Alt+Tab' : 'Tab');

  const isAt = element => soon(() => element.evaluate(it => it === document.activeElement), 2000);

  const goTo = async (element) => {
    for (let i = 0; i < 10; i += 1) {
      if (await element.evaluate(it => it === document.activeElement)) {
        return true;
      }

      await next();
    }

    return false;
  };

  await tickets.focus();
  check(await goTo(showText(tickets)), 'Tab comes to Show text');
  await page.keyboard.press('Enter');
  await page.getByRole('alertdialog').waitFor();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Download' }).focus();
  await page.keyboard.press('Enter');
  check(await says(tickets, TICKETS), 'the text comes');
  check(await isAt(tickets), 'the focus goes to the message, which is read with its text');
  check(await goTo(tickets.getByRole('slider')), 'Tab comes to the timeline');
  await page.keyboard.press('ArrowRight');
  check(await near(tickets, 1), 'an arrow key goes on in it');
  check(await goTo(tickets.getByRole('button', { name: /^English/ })), 'then to the language');
  await page.keyboard.press('Enter');

  const list = page.getByRole('dialog', { name: 'Language of this message' });

  await list.waitFor();
  await page.keyboard.press('Escape');
  check(await isAt(tickets.getByRole('button', { name: /^English/ })), 'and back to it from the list');
  await browser.close();
};

await runParts({
  'works chromium': () => works(chromium),
  'works firefox': () => works(firefox),
  'works webkit': () => works(webkit),
  'words chromium': () => words(chromium),
  'words firefox': () => words(firefox),
  'words webkit': () => words(webkit),
  'keyboard chromium': () => keyboard(chromium),
  'keyboard firefox': () => keyboard(firefox),
  'keyboard webkit': () => keyboard(webkit),
  'pair': pair,
  'search': search,
  'settings': settings,
  'trouble': trouble,
  'drawn computer': () => drawn('computer', { device: WIDE }),
  'drawn iphone': () => drawn('iphone', { device: devices['iPhone 13'] }),
  'drawn android': () => drawn('android', { device: devices['Pixel 5'], colorScheme: 'dark' }),
  'drawn arabic': () => drawn('arabic', { device: devices['Pixel 5'], language: 'ar' }),
});
