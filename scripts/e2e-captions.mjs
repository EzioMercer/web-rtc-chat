// The captions of video and sound files, with a made-up engine that knows each minute of a sound by its length and tone
// (the real one: e2e-speech-model). "works" (Chromium, Firefox, WebKit), in Notes: nothing is asked of Hugging Face
// before the user agrees; the words of the moment shown under the player, following it; a film of several minutes
// written from the minute it is at, and what isn't written yet said; turned off it stops, turned on it goes on from
// there; the language changed; key C; a sound file; kept after a reload; removed, and deleted with all texts. "tab": in
// a tab of its own, with its windows there. "search": what is said in a film found, and gone to. "trouble": a language
// that isn't here, silence, a call meanwhile. "drawn": every state on a computer, phones, in Arabic and with big text,
// with screenshots. npm run e2e -- captions [--shots=folder]
import { chromium, devices, firefox, webkit } from 'playwright';
import { fakeSpeech } from './lib/fakeSpeech.mjs';
import { makeFilm } from './lib/makeFilm.mjs';
import { makeWav } from './lib/makeWav.mjs';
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
import { report } from './report.mjs';

const WIDE = { width: 1000, height: 860 };

// By their length in seconds; of a longer film each minute.
const SOUNDS = {
  10: { language: 'az', words: 'Sabah saat on birdə görüşək.' },
  15: { language: 'en', words: 'This is the song we heard at the market.' },
  20: { language: 'en', words: 'And that was the end of our long journey home.' },
  30: {
    language: 'en',
    words: 'We left the harbour early in the morning, before the first ferry had even turned its lights on. '
      + 'Nobody else was awake, only the gulls above the water and an old man who was mending his nets. '
      + 'By noon the wind had changed, and we could already see the island.',
    as: {
      ru: 'Мы вышли из гавани рано утром, когда первый паром ещё даже не зажёг огни. Никто не проснулся, только '
        + 'чайки кружили над водой, да старик чинил сети. К полудню ветер сменился, и мы уже видели остров.',
    },
  },
  60: [
    { language: 'en', words: 'The first minute is about the mountains and the snow that covers them all year.' },
    { language: 'en', words: 'The second minute is about the river that runs down to the old town.' },
  ],
};
const HELPERS = ['silero_vad.onnx.gz', 'tinylid.bin.gz'];

const { section } = report;

const check = (what, ok) => report.check(ok, what);

const same = (what, got, wanted) => {
  const [is, asked] = [got, wanted].map(value => JSON.stringify(value));

  check(`${what}: ${is}${is === asked ? '' : ` (${asked})`}`, is === asked);
};

const film = (name, seconds, size = { width: 480, height: 270 }) => makeFilm(name, { ...size, seconds });

const start = async (type, files, { device = WIDE, pace, language, bigText, ...options } = {}) => {
  let site;

  const user = await newUser(type, type.name(), {
    device,
    locale: 'en-GB',
    deviceScaleFactor: SHOTS ? 2 : 1,
    // With one, WebKit asks the real Hugging Face, past the made-up one.
    serviceWorkers: 'block',
    ready: async (context) => {
      site = await fakeSpeech(context, SOUNDS, { pace });
      await context.addInitScript((size) => {
        document.addEventListener('DOMContentLoaded', () => {
          document.documentElement.style.fontSize = size;
        });
      }, bigText ? '200%' : '');
    },
    ...options,
  });

  user.page.setDefaultTimeout(10_000);

  if (language) {
    await setLanguage(user.page, language);
  }

  await openNotes(user.page);
  await sendNotes(user.page, 'notes', files);
  await playerOf(user.page, files.at(-1).name).waitFor();

  return { ...user, site };
};

const openNotes = page => run(page, 'store.dispatch(ui.conversationSelected("notes"));');

const playerOf = (page, name) => page.getByRole('group', { name, exact: true });

const messageOf = (page, name) => page.locator('[data-id]').filter({ has: playerOf(page, name) });

// The one that is heard, not the small one that shows a frame.
const mediaOf = player => player.locator('video:not([aria-hidden]), audio');

const captionsOf = page => page.locator('[class*="_captions_"]');

const textOf = async place => (await captionsOf(place).innerText({ timeout: 200 }).catch(() => '')).trim();

const says = (place, words, seconds = 10) => soon(async () => (await textOf(place)).includes(words), seconds * 1000);

const go = (player, seconds) => mediaOf(player).evaluate((media, to) => {
  media.currentTime = to;
}, seconds);

const at = player => mediaOf(player).evaluate(media => media.currentTime);

const near = (player, seconds) => soon(async () => Math.abs(await at(player) - seconds) < 0.6, 5000);

const ready = player => soon(() => mediaOf(player).evaluate(media => media.readyState >= 1 && media.duration > 0));

const button = (player, name) => player.getByRole('button', { name, exact: true });

const showCaptions = player => button(player, 'Show captions');

const hideCaptions = player => button(player, 'Hide captions');

const agree = page => page.getByRole('alertdialog').getByRole('button', { name: 'Download' }).click();

// In a narrow player its button is in the menu.
const turnOn = async (page, player) => {
  if (await showCaptions(player).count()) {
    await showCaptions(player).click();
  } else {
    await button(player, 'More').click();
    await page.getByRole('menuitem', { name: 'Show captions' }).click();
  }
};

const isWritten = page => soon(async () => (
  await run(page, 'return Object.keys(store.getState().speech.work).length;') === 0
), 30_000);

// When a word is said, by its place among them all: the made-up engine gives each as long.
const when = (seconds, words, word) => {
  const all = words.split(' ');

  return 0.5 + (all.indexOf(word) + 0.4) * (seconds - 1) / all.length;
};

const pickFromMenu = async (page, message, item) => {
  await message.click({ button: 'right', position: { x: 24, y: 4 } });
  await page.getByRole('menuitem', { name: item, exact: true }).click();
};

const works = async (type) => {
  section(`${type.name()}: captions turned on`);

  const { browser, page, site } = await start(type, [await film('trip.mp4', 30)]);
  const trip = messageOf(page, 'trip.mp4');
  const player = playerOf(page, 'trip.mp4');

  try {
    await ready(player);
    await go(player, when(30, SOUNDS[30].words, 'harbour'));
    await pause(1200);
    same('nothing is asked by itself', site.asked, []);
    await showCaptions(player).click();

    const question = page.getByRole('alertdialog');

    await question.waitFor();
    check('the question is about captions', /captions/i.test(await question.innerText()));
    check('it says who sees what', (await question.innerText()).includes('Hugging Face, which sees your IP address'));
    await question.getByRole('button', { name: 'Cancel' }).click();
    await question.waitFor({ state: 'detached' });
    check('not agreed, they stay off', await showCaptions(player).isVisible());
    same('and nothing is asked', site.asked, []);

    await showCaptions(player).click();
    await agree(page);
    check('then the words of this moment show', await says(trip, 'harbour'));
    same('only what it needs was downloaded', site.asked, ['models', ...HELPERS, 'en-ru-uk.tzf.gz']);
    check('the button turns them off now', await hideCaptions(player).isVisible());
    await go(player, when(30, SOUNDS[30].words, 'gulls'));
    check('moved on, others show', await says(trip, 'gulls'));
    check('only a part of all that is said', !(await textOf(trip)).includes('harbour'));
    check('it isn\'t played by that', await mediaOf(player).evaluate(media => media.paused));
    // Just after the start: at it, only the play button is there.
    await go(player, 0.2);
    check('where nobody speaks nothing shows', await soon(async () => await textOf(trip) === ''));

    section(`${type.name()}: turned off and on`);
    await hideCaptions(player).click();
    check('they go', await soon(async () => await captionsOf(trip).count() === 0));
    await go(player, when(30, SOUNDS[30].words, 'harbour'));
    await player.focus();
    await page.keyboard.press('c');
    check('C brings them back', await says(trip, 'harbour', 2));
    await page.keyboard.press('c');
    check('and puts them away', await soon(async () => await captionsOf(trip).count() === 0));
    await showCaptions(player).click();
    await says(trip, 'harbour');

    section(`${type.name()}: the language changed`);
    await button(player, 'More').click();
    await page.getByRole('menuitem', { name: 'Language: English' }).click();

    const list = page.getByRole('dialog', { name: 'Language of this message' });

    await list.getByRole('button', { name: /^Russian/ }).click();
    await list.waitFor({ state: 'detached' });
    check('written again in it', await says(trip, 'гавани'));

    section(`${type.name()}: after a reload`);
    await saveHistory(page);

    const before = site.asked.length;

    await page.reload();
    await openNotes(page);
    await ready(player);
    await go(player, when(30, SOUNDS[30].words, 'harbour'));
    check('they are off', await showCaptions(player).isVisible() && await captionsOf(trip).count() === 0);
    await showCaptions(player).click();
    check('and there at once', await says(trip, 'гавани', 2));
    same('nothing is asked again', site.asked.slice(before), []);

    section(`${type.name()}: taken away`);
    await pickFromMenu(page, trip, 'Remove captions');
    check('they go', await soon(async () => await captionsOf(trip).count() === 0));
    await showCaptions(player).click();
    check('turned on, they are written anew', await says(trip, 'harbour'));
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('button', { name: /^Voice to text/ }).click();
    await page.getByRole('button', { name: 'Delete all texts' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').waitFor({ state: 'detached' });
    check('deleted with all texts too', await soon(async () => await captionsOf(trip).count() === 0));
  } finally {
    await browser.close();
  }
};

// One of several minutes, and a sound.
const long = async (type) => {
  section(`${type.name()}: a film of some minutes`);

  const [first, second] = SOUNDS[60].map(({ words }) => words);

  const { browser, page, site } = await start(type, [
    await film('journey.mp4', 140),
    makeWav('song.wav', { seconds: 15 }),
  ], { pace: 120 });
  const journey = messageOf(page, 'journey.mp4');
  const player = playerOf(page, 'journey.mp4');
  const song = messageOf(page, 'song.wav');

  try {
    await player.scrollIntoViewIfNeeded();
    await ready(player);
    await go(player, 60 + when(60, second, 'river'));
    await showCaptions(player).click();
    await agree(page);
    check('it says how far it is', await says(journey, 'Writing out…'));
    check('the minute it is at comes first', await says(journey, 'river'));
    await go(player, when(60, first, 'mountains'));
    check('an earlier one isn\'t written yet, it says so', await says(journey, 'Writing out…', 2));
    check('then it is', await says(journey, 'mountains'));

    section(`${type.name()}: turned off meanwhile`);
    await hideCaptions(player).click();
    check('they go', await soon(async () => await captionsOf(journey).count() === 0));
    await pause(1500);
    await go(player, 60 + when(60, second, 'river'));
    await showCaptions(player).click();
    check('turned on, what there was is there', await says(journey, 'river', 1.5));
    await go(player, 120 + when(20, SOUNDS[20].words, 'journey'));
    check('and it goes on to the end', await says(journey, 'journey'));
    await go(player, when(60, first, 'covers'));
    check('with nothing left out', await says(journey, 'covers'));
    await isWritten(page);

    const { text } = await run(page, 'return Object.values(store.getState().speech.captions)[0].speech;');

    same('each word once, in order', text, [first, second, SOUNDS[20].words].join(' '));
    same('a file of several minutes needs nothing more', site.asked.length, 4);

    section(`${type.name()}: a sound`);
    await song.scrollIntoViewIfNeeded();

    const sound = playerOf(page, 'song.wav');

    await ready(sound);
    await go(sound, when(15, SOUNDS[15].words, 'heard'));
    check('in a narrow one its button is in the menu', await showCaptions(sound).count() === 0);
    await button(sound, 'More').click();
    await page.getByRole('menuitem', { name: 'Show captions' }).click();
    check('its captions are under it', await says(song, 'heard'));
    check('with one download for all', site.asked.length === 4);
  } finally {
    await browser.close();
  }
};

const openTab = async (context, page, name) => {
  const [opened] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name, exact: true }).click(),
  ]);

  await playerOf(opened, name).waitFor();
  opened.setDefaultTimeout(10_000);

  return opened;
};

const tab = async (type) => {
  section(`${type.name()}: in a tab of its own`);

  const { browser, context, page } = await start(type, [
    await film('trip.mp4', 30),
    makeWav('song.wav', { seconds: 15 }),
  ]);

  try {
    const opened = await openTab(context, page, 'trip.mp4');
    const player = playerOf(opened, 'trip.mp4');

    await ready(player);
    await mediaOf(player).evaluate(media => media.pause());
    await go(player, when(30, SOUNDS[30].words, 'harbour'));
    await opened.mouse.move(300, 300);
    await showCaptions(player).click();

    const question = opened.getByRole('alertdialog');

    await question.waitFor();
    check('it is asked there', await page.getByRole('alertdialog').count() === 0);
    check(
      'in the app\'s look',
      await soon(() => question.locator('[class*="_card_"]')
        .evaluate(card => getComputedStyle(card).borderRadius !== '0px')),
    );
    await shot(opened, `tab-${type.name()}-question`);
    await agree(opened);
    check('the words show there', await says(opened, 'harbour'));

    const [text, picture] = await Promise.all([
      captionsOf(opened).locator('p').boundingBox(),
      mediaOf(player).boundingBox(),
    ]);

    check('over the picture', text.y > picture.y && text.y + text.height <= picture.y + picture.height);
    check('not over the buttons', text.y + text.height <= (await player.getByRole('slider').first().boundingBox()).y);
    await shot(opened, `tab-${type.name()}`);
    check('and in the chat too', await captionsOf(messageOf(page, 'trip.mp4')).count() === 1);
    await button(player, 'More').click();
    await opened.getByRole('menuitem', { name: 'Language: English' }).click();
    await opened.getByRole('dialog', { name: 'Language of this message' }).getByRole('button', { name: /^Russian/ })
      .click();
    check('the language is changed there too', await says(opened, 'гавани'));
    await opened.close();

    const other = await openTab(context, page, 'song.wav');
    const sound = playerOf(other, 'song.wav');

    await ready(sound);
    await mediaOf(sound).evaluate(media => media.pause());
    await go(sound, when(15, SOUNDS[15].words, 'heard'));
    await showCaptions(sound).click();
    check('a sound\'s too', await says(other, 'heard'));
    await shot(other, `tab-${type.name()}-sound`);
  } finally {
    await browser.close();
  }
};

const search = async () => {
  section('what is said in a film found');

  const { browser, page } = await start(chromium, [await film('trip.mp4', 30)]);
  const trip = messageOf(page, 'trip.mp4');
  const player = playerOf(page, 'trip.mp4');

  try {
    await ready(player);
    await go(player, when(30, SOUNDS[30].words, 'harbour'));
    await showCaptions(player).click();
    await agree(page);
    await says(trip, 'harbour');
    await hideCaptions(player).click();
    await go(player, 0);

    const results = page.getByRole('region', { name: 'Found' });

    await page.getByRole('searchbox', { name: 'Search all chats' }).fill('gulls');
    check('it is found', await soon(async () => await results.getByRole('listitem').count() === 1));

    const row = (await results.getByRole('listitem').innerText()).replace(/\s+/g, ' ');

    check(`with its time: ${row}`, row.includes('0:14'));
    check('it can be looked for among what is said', await results.getByRole('radio', { name: 'Voice' }).count() === 1);
    await shot(page, 'search-found');
    await results.getByRole('listitem').getByRole('button').click();
    check('it goes there', await near(player, when(30, SOUNDS[30].words, 'gulls') - 0.5));
    check('with its captions on', await says(trip, 'gulls'));
    check('the word stands out', await soon(
      async () => await captionsOf(trip).locator('mark').innerText() === 'gulls',
    ));
    check('and doesn\'t play', await mediaOf(player).evaluate(media => media.paused));
    await shot(page, 'search-opened');
  } finally {
    await browser.close();
  }
};

const trouble = async () => {
  section('what keeps them away');

  const { browser, page, site } = await start(chromium, [
    makeWav('other.wav', { seconds: 10 }),
    makeWav('silent.wav', { seconds: 9 }),
    await film('journey.mp4', 140),
    await film('trip.mp4', 30),
  ], { pace: 60 });
  const [other, silent, journey, trip] = ['other.wav', 'silent.wav', 'journey.mp4', 'trip.mp4']
    .map(name => messageOf(page, name));

  const show = async (name) => {
    await playerOf(page, name).scrollIntoViewIfNeeded();
    await ready(playerOf(page, name));
    await go(playerOf(page, name), 5);
    await turnOn(page, playerOf(page, name));
  };

  try {
    site.down = true;
    await show('trip.mp4');
    await agree(page);
    check('offline it says so', await says(trip, 'The languages can\'t be downloaded now.'));
    await shot(page, 'state-offline');
    site.down = false;
    await trip.getByRole('button', { name: 'Try again' }).click();
    await agree(page);
    await go(playerOf(page, 'trip.mp4'), when(30, SOUNDS[30].words, 'harbour'));
    check('and comes when tried again', await says(trip, 'harbour'));

    await show('other.wav');
    check('a language that isn\'t here is named', await says(other, 'This sounds like Azerbaijani'));
    await shot(other, 'state-missing');
    await other.getByRole('button', { name: /^Download \(/ }).click();
    check('downloaded, its captions show', await says(other, 'saat'));
    await show('silent.wav');
    check('where nobody speaks it says so', await says(silent, 'No words heard.'));
    await shot(silent, 'state-silent');

    section('a call meanwhile');
    await run(page, `
      const { callStarted } = await import('/web-rtc-chat/src/store/call/callSlice.ts');
      const { CallStatus } = await import('/web-rtc-chat/src/store/call/types.ts');
      const status = CallStatus.Outgoing;
      store.dispatch(callStarted({ key: 'notes', status, video: false, echoGuard: false }));
    `);
    await playerOf(page, 'journey.mp4').focus();
    await page.keyboard.press('c');
    check('it waits for its end, and says so', await says(journey, 'Goes on after the call.'));
    await pause(2000);
    check('as long as it takes', (await textOf(journey)).includes('Goes on after the call.'));
    await run(page, `
      const { callEnded } = await import('/web-rtc-chat/src/store/call/callSlice.ts');
      store.dispatch(callEnded());
    `);
    await go(playerOf(page, 'journey.mp4'), when(60, SOUNDS[60][0].words, 'mountains'));
    check('then it goes on', await says(journey, 'mountains'));
  } finally {
    await browser.close();
  }
};

// Every state of the captions on a computer, one picture each.
const drawnStates = async () => {
  section('drawn: every state');

  const { browser, page, site } = await start(chromium, [
    await film('upright.mp4', 30, { width: 270, height: 480 }),
    makeWav('song.wav', { seconds: 15 }),
    await film('journey.mp4', 140, { width: 640, height: 360 }),
    await film('trip.mp4', 30, { width: 640, height: 360 }),
  ], { pace: 100 });
  const [upright, song, journey, trip] = ['upright.mp4', 'song.wav', 'journey.mp4', 'trip.mp4']
    .map(name => messageOf(page, name));
  const [video, sound, tall] = ['trip.mp4', 'song.wav', 'upright.mp4'].map(name => playerOf(page, name));

  const heightOf = async message => (await message.boundingBox()).height;

  try {
    await ready(video);
    await go(video, when(30, SOUNDS[30].words, 'harbour'));
    await showCaptions(video).hover();
    await shot(trip, 'video-01-off');
    await showCaptions(video).click();
    await page.getByRole('alertdialog').waitFor();
    await shot(page, 'video-02-question');

    let come;

    site.hold = new Promise((resolve) => {
      come = resolve;
    });
    await agree(page);
    await says(trip, 'Downloading…');
    await shot(trip, 'video-03-downloading');
    come();
    await says(trip, 'Writing out…');
    await shot(trip, 'video-04-being-written');
    await says(trip, 'harbour');
    await shot(trip, 'video-05-on');

    const height = await heightOf(trip);

    await isWritten(page);
    await go(video, when(30, SOUNDS[30].words, 'awake,'));
    await says(trip, 'awake');
    await shot(trip, 'video-06-next-words');
    same('the message is as high with every caption', await heightOf(trip), height);
    await go(video, 0.2);
    await soon(async () => await textOf(trip) === '');
    await shot(trip, 'video-07-nobody-speaks');
    same('and with none', await heightOf(trip), height);
    await go(video, when(30, SOUNDS[30].words, 'gulls'));
    await button(video, 'More').click();
    await shot(page, 'video-08-menu');
    await page.getByRole('menuitem', { name: 'Language: English' }).click();
    await page.getByRole('dialog', { name: 'Language of this message' }).waitFor();
    await shot(page, 'video-09-languages');
    await page.keyboard.press('Escape');

    await button(video, 'Full screen').click();
    await page.mouse.move(400, 300);
    await shot(page, 'full-01-buttons');
    await mediaOf(video).evaluate((media) => {
      media.muted = true;
      void media.play();
    });
    await page.mouse.move(410, 310);
    await go(video, when(30, SOUNDS[30].words, 'its'));
    await soon(async () => await button(video, 'Pause').evaluate(one => getComputedStyle(one).opacity === '0'), 6000);
    await says(page, 'gulls');
    await shot(page, 'full-02-playing-nobody-moves');
    await mediaOf(video).evaluate(media => media.pause());
    await page.mouse.move(400, 300);
    await button(video, 'Exit full screen').click();

    await journey.scrollIntoViewIfNeeded();
    await ready(playerOf(page, 'journey.mp4'));
    await go(playerOf(page, 'journey.mp4'), when(60, SOUNDS[60][0].words, 'mountains'));
    await showCaptions(playerOf(page, 'journey.mp4')).click();
    await says(journey, 'mountains');
    await go(playerOf(page, 'journey.mp4'), 130);
    await says(journey, 'Writing out…');
    await shot(journey, 'video-10-not-written-yet');

    await sound.scrollIntoViewIfNeeded();
    await ready(sound);
    await isWritten(page);
    await go(sound, when(15, SOUNDS[15].words, 'heard'));
    await button(sound, 'More').click();
    await shot(page, 'sound-01-menu');
    await page.getByRole('menuitem', { name: 'Show captions' }).click();
    await says(song, 'heard');
    await shot(song, 'sound-02-on');

    await tall.scrollIntoViewIfNeeded();
    await ready(tall);
    await go(tall, when(30, SOUNDS[30].words, 'harbour'));
    await turnOn(page, tall);
    await says(upright, 'harbour');
    await shot(upright, 'video-11-upright');
    await isWritten(page);
    await upright.click({ button: 'right', position: { x: 24, y: 4 } });
    await page.getByRole('menuitem', { name: 'Remove captions' }).waitFor();
    await shot(page, 'video-12-message-menu');
  } finally {
    await browser.close();
  }
};

// A video, a sound and their captions, then the video in full screen.
const drawn = async (name, type, options) => {
  section(`drawn: ${name}`);

  const { browser, page } = await start(type, [
    makeWav('song.wav', { seconds: 15 }),
    await film('trip.mp4', 30, { width: 640, height: 360 }),
  ], options);

  try {
    for (const [file, seconds, word] of [['trip.mp4', 30, 'awake,'], ['song.wav', 15, 'heard']]) {
      const player = playerOf(page, file);

      await player.scrollIntoViewIfNeeded();
      await ready(player);
      await go(player, when(seconds, SOUNDS[seconds].words, word));
      await player.focus();

      // Whatever the language and the device's size.
      if (file === 'trip.mp4') {
        await run(page, `
          const { showCaptions } = await import('/web-rtc-chat/src/store/thunks/speech/showCaptions.ts');
          store.dispatch(showCaptions({ chat: 'notes', id: a }));
        `, await messageOf(page, file).getAttribute('data-id'));
        await page.getByRole('alertdialog').waitFor();
        await shot(page, `${name}-question`);
        await page.getByRole('alertdialog').getByRole('button').last().click();
      } else {
        await player.getByRole('button').last().click();
        await shot(page, `${name}-menu`);
        await page.locator('[role="menuitem"]').first().waitFor();
        await page.keyboard.press('Escape');
        await run(page, `
          const { showCaptions } = await import('/web-rtc-chat/src/store/thunks/speech/showCaptions.ts');
          store.dispatch(showCaptions({ chat: 'notes', id: a }));
        `, await messageOf(page, file).getAttribute('data-id'));
      }

      check(`${file}: its words show`, await says(messageOf(page, file), word));
    }

    check('nothing is wider than the screen', await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ));
    await shot(page, name);

    const video = playerOf(page, 'trip.mp4');

    await video.scrollIntoViewIfNeeded();
    await video.getByRole('button').last().click();
    await soon(() => video.evaluate(element => element.getBoundingClientRect().width === innerWidth));

    const [text, line] = await Promise.all([
      captionsOf(video).locator('p').boundingBox(),
      video.getByRole('slider').first().boundingBox(),
    ]);
    const { width, height } = page.viewportSize();

    check('in full screen they are clear of the buttons', text.y + text.height <= line.y);
    check('and inside it', text.x >= 0 && text.x + text.width <= width && text.y >= 0 && text.y < height);
    await shot(page, `${name}-full`);
  } finally {
    await browser.close();
  }
};

await runParts({
  'works chromium': () => works(chromium),
  'works firefox': () => works(firefox),
  'works webkit': () => works(webkit),
  'long chromium': () => long(chromium),
  'long firefox': () => long(firefox),
  'long webkit': () => long(webkit),
  'tab chromium': () => tab(chromium),
  'tab firefox': () => tab(firefox),
  'tab webkit': () => tab(webkit),
  'search': search,
  'trouble': trouble,
  'drawn states': drawnStates,
  'drawn iphone': () => drawn('iphone', webkit, { device: devices['iPhone 13'] }),
  'drawn android': () => drawn('android', chromium, { device: devices['Pixel 5'], colorScheme: 'dark' }),
  'drawn arabic': () => drawn('arabic', chromium, { device: devices['Pixel 5'], language: 'ar' }),
  'drawn big text': () => drawn('big-text', chromium, { device: { width: 1500, height: 1000 }, bigText: true }),
});
