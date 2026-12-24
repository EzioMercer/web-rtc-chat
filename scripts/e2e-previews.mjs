// What files show in a chat, and when they are read, in Chromium, Firefox and WebKit with saved files (after a reload):
// a picture, a video and a sound are read from storage only near the screen, let go of once far from it with their
// place kept as big, and read again on the way back; one being played stays; a zip and a PDF are never read for being
// on screen, only checked, and say so when their content is missing.
//   npm run e2e -- previews [--shots=folder]
import { mkdirSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { newContext } from './newContext.mjs';
import { report } from './report.mjs';

const SHOTS = process.argv[2];

const { note, section, problem } = report;

const check = (what, ok) => report.check(ok, what);

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const waitFor = async (what, seconds, test) => {
  for (let i = 0; i < seconds * 10; i += 1) {
    if (await test()) {
      return true;
    }

    await pause(100);
  }

  problem(`timed out: ${what}`);

  return false;
};

const shot = async (page, name) => {
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const start = async (type, options = {}) => {
  const browser = await type.launch();
  const context = await newContext(browser, { locale: 'en-GB', viewport: { width: 1000, height: 700 }, ...options });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[page error] ${err.message}`));
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();

  return { browser, page };
};

const reload = async (page) => {
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
};

const list = page => page.getByRole('region', { name: 'Messages' });

// Where the list is: how far from its end and its top, and how high it is.
const where = page => list(page).evaluate(el => ({
  end: Math.round(el.scrollHeight - el.scrollTop - el.clientHeight),
  height: el.scrollHeight,
}));

const bubble = (page, name) => page.locator('[data-id]').filter({ hasText: name });

const saved = page => page.evaluate(async () => {
  const { historySaver } = await import('/web-rtc-chat/src/core/history/historySaver.ts');
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { fileIndex } = await import('/web-rtc-chat/src/core/history/fileIndex.ts');

  await historySaver.flush();

  return store.getState().chat.conversations.notes.every(m => m.kind !== 1 || fileIndex.of('notes', m.id));
});

// Files in Notes, then enough texts that they are far from the end of the chat.
const files = async (type) => {
  const name = type.name();

  section(`${name}: when files are read`);

  const { browser, page } = await start(type);

  await page.evaluate(async (texts) => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { sendFiles } = await import('/web-rtc-chat/src/store/thunks/chat/sendFiles.ts');
    const { sendMessage } = await import('/web-rtc-chat/src/store/thunks/chat/sendMessage.ts');

    const picture = await new Promise((resolve) => {
      const canvas = document.createElement('canvas');

      canvas.width = 800;
      canvas.height = 600;
      canvas.getContext('2d').fillRect(0, 0, 800, 600);
      canvas.toBlob(resolve, 'image/png');
    });
    // Twenty seconds of silence, a WAV file.
    const seconds = 20;
    const wav = new DataView(new ArrayBuffer(44 + 8000 * seconds));

    const word = (at, text) => [...text].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));

    word(0, 'RIFF');
    wav.setUint32(4, 36 + 8000 * seconds, true);
    word(8, 'WAVEfmt ');
    wav.setUint32(16, 16, true);
    wav.setUint16(20, 1, true);
    wav.setUint16(22, 1, true);
    wav.setUint32(24, 8000, true);
    wav.setUint32(28, 8000, true);
    wav.setUint16(32, 1, true);
    wav.setUint16(34, 8, true);
    word(36, 'data');
    wav.setUint32(40, 8000 * seconds, true);
    new Uint8Array(wav.buffer, 44).fill(128);

    const noise = crypto.getRandomValues(new Uint8Array(60_000));

    await store.dispatch(sendFiles('notes', [
      new File([picture], 'photo.png', { type: 'image/png' }),
      new File([wav.buffer], 'song.wav', { type: 'audio/wav' }),
      new File([noise], 'things.zip', { type: 'application/zip' }),
      new File([noise.slice(0, 50_000)], 'lost.zip', { type: 'application/zip' }),
      new File(['%PDF-1.4'], 'paper.pdf', { type: 'application/pdf' }),
    ]));

    for (let i = 0; i < texts; i += 1) {
      store.dispatch(sendMessage('notes', `note ${i}`));
    }
  }, 120);
  await waitFor('files saved', 20, () => saved(page));
  // One whose content was lost.
  await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const { fileIndex } = await import('/web-rtc-chat/src/core/history/fileIndex.ts');
    const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');
    const lost = store.getState().chat.conversations.notes.find(m => m.name === 'lost.zip');

    await fileStore.remove([fileIndex.of('notes', lost.id).id]);
  });
  await reload(page);
  // Counts what is read of each file from here on.
  await page.evaluate(async () => {
    const { fileStore } = await import('/web-rtc-chat/src/core/storage/fileStore.ts');
    const read = fileStore.read;

    window.reads = [];
    fileStore.read = (shape, n) => {
      window.reads.push(shape.size);

      return read(shape, n);
    };
  });

  const reads = () => page.evaluate(() => window.reads.length);

  await page.getByText('Notes', { exact: true }).first().click();
  await bubble(page, 'note 119').waitFor();

  const up = async () => {
    await list(page).evaluate((el) => {
      el.scrollTop = 0;
    });
    await pause(100);
  };

  await waitFor('the chat read up to its files', 20, async () => {
    await up();

    return await bubble(page, 'photo.png').count() > 0;
  });
  await up();

  const photo = bubble(page, 'photo.png').locator('img');
  const song = bubble(page, 'song.wav').locator('audio');

  await waitFor('the picture shown', 10, () => photo.evaluate(img => img.complete && img.naturalWidth === 800));
  check('a picture near the screen is read and shown', await photo.isVisible());
  await waitFor('the sound read', 10, () => song.evaluate(el => el.src.startsWith('blob:')));
  await pause(500);
  check(`a zip and a PDF on screen aren't read (${await reads()} pieces)`, await reads() === 2);
  check(
    'a zip can be opened',
    await bubble(page, 'things.zip').getByRole('button', { name: 'things.zip' }).isVisible(),
  );
  check(
    'one whose content is missing says so',
    await bubble(page, 'lost.zip').getByText('This file is missing on this device.').isVisible()
    && await bubble(page, 'lost.zip').getByRole('button', { name: 'lost.zip' }).count() === 0,
  );
  await shot(page, `files-${name}`);

  const { height } = await where(page);

  const down = () => list(page).evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });

  await down();
  await waitFor('the picture let go of', 10, async () => await photo.count() === 0);
  check('far from the screen, the picture is let go of', await photo.count() === 0);
  check('and the sound', await song.evaluate(el => !el.src));
  check('nothing moves as they go', (await where(page)).height === height);
  await up();
  await waitFor('the picture shown again', 10, () => photo.evaluate(img => img.complete && img.naturalWidth === 800));
  check('back near the screen, it is read again', await reads() === 4);
  check('nothing moves as they come back', (await where(page)).height === height);

  // Played, it goes on wherever the list is; stopped halfway, it is still there.
  await waitFor('the sound read again', 10, () => song.evaluate(el => el.src.startsWith('blob:')));

  const plays = await song.evaluate(el => el.play().then(() => true, () => false));

  if (plays) {
    await down();
    await waitFor('the picture let go of again', 10, async () => await photo.count() === 0);
    check('one being played stays', await song.evaluate(el => el.src.startsWith('blob:') && !el.paused));
    await song.evaluate(el => el.pause());
    await up();
    await down();
    await waitFor('the picture let go of once more', 10, async () => await photo.count() === 0);
    check('one stopped halfway stays too', await song.evaluate(el => el.currentTime > 0 && el.src !== ''));
    await song.evaluate((el) => {
      el.currentTime = 19.8;

      return el.play();
    });
    await waitFor('let go of once it ended', 10, () => song.evaluate(el => !el.src));
    check('ended, it is let go of', await song.evaluate(el => !el.src));
  } else {
    note(`${name} plays no sound here`);
  }

  await browser.close();
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await runParts({
  'read chromium': () => files(chromium),
  'read firefox': () => files(firefox),
  'read webkit': () => files(webkit),
});
