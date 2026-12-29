// Big saved files are never whole in memory. "played": a video and a long sound, saved, after a reload. In Chromium
// they are read as they are played, through the service worker: few pieces for what shows, a jump reading only what is
// there, nothing of them on the disk unencrypted, played in a tab of their own too, and let go of far from the screen.
// Firefox would keep what it plays on the disk and Safari may, so there they are read whole, as small ones are.
// "downloaded": in Chromium, Firefox and WebKit a big file goes to the disk piece by piece, with its name and every
// byte.
//   npm run e2e -- big-files
import { createHash, randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { createIdentity } from './lib/createIdentity.mjs';
import { makeVideo } from './lib/makeVideo.mjs';
import { openApp } from './lib/openApp.mjs';
import { pause } from './lib/pause.mjs';
import { run } from './lib/run.mjs';
import { runParts } from './lib/runParts.mjs';
import { saveHistory } from './lib/saveHistory.mjs';
import { tempDir } from './lib/tempDir.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { report } from './report.mjs';

const { note, section } = report;

const check = (what, ok) => report.check(ok, what);

const MB = 1024 * 1024;

const SOUND_MB = 20;
const FILM_MB = 24;

const SOUND = 'concert.wav';
const FILM = 'holiday.mov';
// No browser plays it.
const OLD = 'old film.avi';
// Letters no plain file name header can hold.
const ARCHIVE = 'Отчёт за год (копия).zip';

// Noise, so that any part of it can be found again: a WAV file of 8-bit sound, 8000 a second.
const makeSound = () => {
  const sound = randomBytes(SOUND_MB * MB);

  sound.write('RIFF', 0);
  sound.writeUInt32LE(sound.length - 8, 4);
  sound.write('WAVEfmt ', 8);
  sound.writeUInt32LE(16, 16);
  sound.writeUInt16LE(1, 20);
  sound.writeUInt16LE(1, 22);
  sound.writeUInt32LE(8000, 24);
  sound.writeUInt32LE(8000, 28);
  sound.writeUInt16LE(1, 32);
  sound.writeUInt16LE(8, 34);
  sound.write('data', 36);
  sound.writeUInt32LE(sound.length - 44, 40);

  return { name: SOUND, mimeType: 'audio/wav', buffer: sound };
};

// Saves files in Notes as they are, with `texts` messages after them, then opens the app again: nothing of them is in
// memory, and what is read of each is counted from here on (`pieces`).
const keep = async (page, files, texts) => {
  await page.evaluate(() => {
    const input = document.createElement('input');

    input.type = 'file';
    input.id = 'from-test';
    document.body.append(input);
  });

  for (const file of files) {
    await page.locator('#from-test').setInputFiles(file);
    await run(page, `
      const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
      const { sendSmallerChosen } = await import('/web-rtc-chat/src/store/settings/settingsSlice.ts');

      store.dispatch(sendSmallerChosen(false));
      await store.dispatch(sendFiles('notes', [...document.querySelector('#from-test').files]));
    `);
  }

  await run(page, `
    const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');

    for (let i = 0; i < a; i += 1) {
      store.dispatch(sendMessage('notes', 'note ' + i));
    }
  `, texts);
  await waitFor('the files saved', 30, () => run(page, `
    const { fileIndex } = await import('/web-rtc-chat/src/core/history/fileIndex.ts');

    return store.getState().chat.notes.messages.every(m => m.kind !== 1 || fileIndex.of('notes', m.id));
  `));
  await saveHistory(page);
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  await page.evaluate(async () => {
    const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');
    const { read } = fileStore;

    window.pieces = [];
    fileStore.read = (shape, n) => {
      window.pieces.push([shape.size, n]);

      return read(shape, n);
    };
  });
  await page.getByText('Notes', { exact: true }).first().click();
};

// How many pieces of the file as big as `bytes` were read since the last time, and forgets them.
const piecesOf = (page, bytes) => page.evaluate((size) => {
  const read = window.pieces.filter(([of]) => of === size).map(([, n]) => n);

  window.pieces = window.pieces.filter(([of]) => of !== size);

  return { count: read.length, last: read.at(-1) };
}, bytes);

const bubble = (page, name) => page.locator('[data-id]').filter({ hasText: name });

const scroll = (page, to) => page.getByRole('region', { name: 'Messages' }).evaluate((list, end) => {
  list.scrollTop = end ? list.scrollHeight : 0;
}, to === 'end');

// Plays from `at` for a moment: whether it got there, and how far it went on.
const playFrom = (player, at) => player.evaluate(async (media, start) => {
  const soon = (promise, ms) => Promise.race([
    promise.then(() => true),
    new Promise((resolve) => {
      setTimeout(() => resolve(false), ms);
    }),
  ]);

  const there = new Promise(resolve => media.addEventListener('seeked', resolve, { once: true }));

  media.currentTime = start;

  const jumped = await soon(there, 10_000);
  const played = await soon(media.play(), 5000);

  for (let i = 0; i < 50 && media.currentTime < start + 0.3; i += 1) {
    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });
  }

  media.pause();

  const { currentTime, error } = media;

  return { ok: jumped && played && currentTime >= start + 0.3, at: currentTime, error: error?.message };
}, at);

const ready = player => player.evaluate(media => media.readyState >= 2 && media.duration > 0).catch(() => false);

// The files of a folder that hold any of `parts`.
const holding = (dir, parts) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => join(entry.parentPath, entry.name))
  .filter((file) => {
    try {
      const bytes = readFileSync(file);

      return parts.some(part => bytes.includes(part));
    } catch {
      // Gone meanwhile.
      return false;
    }
  });

const playedInChromium = async () => {
  section('Chromium: read as they are played');

  // An ordinary window, whose files are on the disk (a test's own is like a private one).
  const dir = tempDir('big-files');
  const context = await chromium.launchPersistentContext(dir, {
    locale: 'en-GB',
    viewport: { width: 1000, height: 760 },
    reducedMotion: 'reduce',
    args: ['--autoplay-policy=no-user-gesture-required'],
  });

  try {
    const page = context.pages()[0];
    const sound = makeSound();
    // Not as a .mov: Chromium opens no tab for one.
    const film = await makeVideo(FILM, { bytes: FILM_MB * MB });
    const old = { name: OLD, mimeType: 'video/x-msvideo', buffer: randomBytes(6 * MB) };
    const samples = Array.from({ length: SOUND_MB }, (_, n) => sound.buffer.subarray(n * MB + 500, n * MB + 564));

    page.on('pageerror', err => note(`[page error] ${err.message}`));
    await page.goto(APP_URL);
    await createIdentity(page);
    // Enough texts to be far from the files (see KEEP_NEAR).
    await keep(page, [old, sound, film], 120);

    const audio = bubble(page, SOUND).locator('audio');
    const video = bubble(page, FILM).locator('video');

    await waitFor('the files on the page', 20, async () => {
      await scroll(page, 'start');

      return await video.count() > 0;
    });
    await waitFor('the video ready', 15, () => ready(video));
    check('its first picture shows', await video.evaluate(el => el.videoWidth === 1080 && el.videoHeight === 1920));
    check(
      'both have an address of their own',
      (await Promise.all([video, audio].map(player => player.evaluate(el => el.src))))
        .every(src => src.includes('/saved-file/')),
    );
    await pause(500);

    const film0 = await piecesOf(page, film.buffer.length);
    const sound0 = await piecesOf(page, sound.buffer.length);

    check(
      `few pieces are read before Play (${film0.count} of ${FILM_MB}, ${sound0.count} of ${SOUND_MB})`,
      film0.count > 0 && film0.count <= 8 && sound0.count <= 8,
    );

    const start = await playFrom(video, 0.5);

    check(`the video plays (${JSON.stringify(start)})`, start.ok);

    // 8000 bytes a second: near the end, in a piece not read yet.
    const late = (SOUND_MB - 4) * MB / 8000;
    const jump = await playFrom(audio, late);
    const sound1 = await piecesOf(page, sound.buffer.length);

    check(`a jump in the sound goes on there (${JSON.stringify(jump)})`, jump.ok);
    check(`and reads what is there, not what is between (${sound1.count})`, sound1.count > 0 && sound1.count <= 8);
    check('nothing of it is on the disk unencrypted', holding(dir, samples).length === 0);

    const [tab] = await Promise.all([
      context.waitForEvent('page'),
      bubble(page, FILM).getByRole('button', { name: FILM, exact: true }).click(),
    ]);

    await tab.waitForURL('**/saved-file/*');
    await waitFor('the video in its tab', 10, () => ready(tab.locator('video')));

    const opened = await playFrom(tab.locator('video'), 1);

    check(`it plays in a tab of its own (${JSON.stringify(opened)})`, opened.ok);
    await tab.close();

    await playFrom(audio, sound.buffer.length / 8000 - 0.4);
    await audio.evaluate(el => el.play());
    await waitFor('the sound at its end', 10, () => audio.evaluate(el => el.ended || !el.src));
    await scroll(page, 'end');
    check(
      'far from the screen the sound is let go of',
      await waitFor('the sound let go of', 10, () => audio.evaluate(el => !el.src)),
    );

    await scroll(page, 'start');

    const [empty, saved] = await Promise.all([
      context.waitForEvent('page'),
      page.waitForEvent('download'),
      bubble(page, OLD).getByRole('button', { name: OLD, exact: true }).click(),
    ]);

    check('one it can\'t play is downloaded under its name instead', saved.suggestedFilename() === OLD);
    check('and leaves no empty tab', await waitFor('the tab closed', 5, () => empty.isClosed()));
  } finally {
    await context.close();
  }
};

const playedWhole = async (type) => {
  const name = type.name();

  section(`${name}: read whole, never on the disk`);

  const { browser, page } = await openApp(type, name, { locale: 'en-GB', device: { width: 1000, height: 760 } });

  try {
    const sound = makeSound();

    await createIdentity(page);
    await keep(page, [sound], 0);

    const audio = bubble(page, SOUND).locator('audio');

    await waitFor('the sound read', 20, () => audio.evaluate(el => el.src.startsWith('blob:')).catch(() => false));
    check('it is read whole', (await piecesOf(page, sound.buffer.length)).count === SOUND_MB);
    // WebKit's build for Linux can't open about every sixth big Blob, in an empty page too, and then can: again, then.
    await waitFor('the sound ready', 20, async () => await ready(audio) || audio.evaluate((el) => {
      if (el.error) {
        el.load();
      }

      return false;
    }));

    const jump = await playFrom(audio, (SOUND_MB - 4) * MB / 8000);

    check(`and plays, also after a jump (${JSON.stringify(jump)})`, jump.ok);
  } finally {
    await browser.close();
  }
};

const sha = bytes => createHash('sha256').update(bytes).digest('hex');

const downloaded = async (type) => {
  const name = type.name();

  section(`${name}: downloaded piece by piece`);

  const { browser, page } = await openApp(type, name, {
    locale: 'en-GB',
    device: { width: 1000, height: 760 },
    acceptDownloads: true,
    // Without a language of its own, as in a container, Chromium on Linux calls a file with other letters "download".
    launch: { env: { ...process.env, LC_ALL: 'C.UTF-8' } },
  });

  try {
    const archive = { name: ARCHIVE, mimeType: 'application/zip', buffer: randomBytes(12 * MB + 345) };

    await createIdentity(page);
    await keep(page, [archive], 0);
    // What is built in memory gets an address.
    await page.evaluate(() => {
      const { createObjectURL } = URL;

      window.built = 0;
      URL.createObjectURL = (blob) => {
        window.built += blob.size;

        return createObjectURL.call(URL, blob);
      };
    });
    await bubble(page, ARCHIVE).getByRole('button', { name: ARCHIVE, exact: true }).waitFor();
    check('nothing of it is read before', (await piecesOf(page, archive.buffer.length)).count === 0);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      bubble(page, ARCHIVE).getByRole('button', { name: ARCHIVE, exact: true }).click(),
    ]);
    const path = await download.path();

    check(`its name is kept (${download.suggestedFilename()})`, download.suggestedFilename() === ARCHIVE);
    check('and every byte', sha(readFileSync(path)) === sha(archive.buffer));
    check('each piece is read once', (await piecesOf(page, archive.buffer.length)).count === 13);
    check('it was never whole in memory', await page.evaluate(() => window.built) === 0);
  } finally {
    await browser.close();
  }
};

await runParts({
  'played chromium': playedInChromium,
  'played firefox': () => playedWhole(firefox),
  'played webkit': () => playedWhole(webkit),
  'downloaded chromium': () => downloaded(chromium),
  'downloaded firefox': () => downloaded(firefox),
  'downloaded webkit': () => downloaded(webkit),
});
