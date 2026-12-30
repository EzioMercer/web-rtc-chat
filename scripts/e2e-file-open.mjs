// A file's bubble: tapping the file (its icon, name or picture) opens it in a new tab when the browser shows that type
// itself (pictures but SVG, video, audio, PDF), and downloads anything else, so a received HTML or SVG never runs in
// the app's origin; an iPhone's .mov and a WAV play in their tab in every browser, and a video that can't be played is
// downloaded under its name. Tapping the rest of the bubble (or the right button, or a long press) opens its menu:
// Open, Download, Reply, Forward, Delete. Playing a video doesn't open the menu. In Chromium, Firefox and WebKit, and
// as a phone.
//   npm run e2e -- file-open [--shots=folder]
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { chromium, devices, firefox, webkit } from 'playwright';
import { SHOTS } from './lib/shots.mjs';
import { shot } from './lib/shot.mjs';
import { makeVideo } from './lib/makeVideo.mjs';
import { addContact } from './lib/addContact.mjs';
import { newUser } from './lib/newUser.mjs';
import { pause } from './lib/pause.mjs';
import { soon } from './lib/soon.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const WIDE = { width: 1000, height: 760 };

const { section } = report;

const check = (what, ok) => report.check(ok, what);

// A 40x30 picture, red to orange.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAgUlEQVR4nO3NEQLCAABG4R3swWAQBINgEARBEASDIAiCIAiCIAiC'
  + 'IAiCIAiCIAiC4B2mawT/d4GvECyxwg52scYeNtjHAQ5xhGOcYItTnOEcF7jEFa5xg1vc4R4PeMQTnvGCV7zhHR/4xBe+8YNfisSJ'
  + 'EydOnDhx4sSJEydO/L/xD4sSp8rwfaFpAAAAAElFTkSuQmCC',
  'base64',
);
const PDF = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\n'
  + 'trailer<</Root 1 0 R>>\n%%EOF\n';
// What a hostile sender would like to run in our page.
const ATTACK = '<script>window.opener && (window.opener.__attacked = true); document.title = "ran"</script>';
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" onload="window.opener.__attacked = true">${ATTACK}</svg>`;

// Half a second of silence, 8000 bytes a second.
const wav = () => {
  const head = Buffer.alloc(44);

  head.write('RIFF', 0);
  head.writeUInt32LE(36 + 4000, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(8000, 24);
  head.writeUInt32LE(8000, 28);
  head.writeUInt16LE(1, 32);
  head.writeUInt16LE(8, 34);
  head.write('data', 36);
  head.writeUInt32LE(4000, 40);

  return Buffer.concat([head, Buffer.alloc(4000, 128)]);
};

const film = (await makeVideo('film.mp4', { seconds: 1, bytes: 0 })).buffer;

const FILES = [
  { name: 'photo.png', mime: 'image/png', bytes: [...PNG], opens: true },
  { name: 'report.pdf', mime: 'application/pdf', text: PDF, opens: true },
  { name: 'clip.mp4', mime: 'video/mp4', bytes: [...film], plays: 'VIDEO' },
  // What an iPhone films: Chromium's own tab doesn't know the type.
  { name: 'phone.mov', mime: 'video/quicktime', bytes: [...film], plays: 'VIDEO' },
  // Firefox's own tab downloads it.
  { name: 'sound.wav', mime: 'audio/wav', bytes: [...wav()], plays: 'AUDIO' },
  { name: 'broken.mp4', mime: 'video/mp4', text: 'not really a video', opens: false },
  { name: 'page.html', mime: 'text/html', text: ATTACK, opens: false },
  { name: 'drawing.svg', mime: 'image/svg+xml', text: SVG, opens: false },
  { name: 'notes.txt', mime: 'text/plain', text: 'Some notes', opens: false },
  { name: 'data.bin', mime: 'application/octet-stream', text: 'binary', opens: false },
];

const sha = bytes => createHash('sha256').update(bytes).digest('hex');

const bytesOf = file => (file.bytes ? Buffer.from(file.bytes) : Buffer.from(file.text));

// The files as if Friend had sent them: in the chat and in this session's memory.
const receive = (page, files) => page.evaluate(async (list) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
  const { memoryFiles } = await import('/web-rtc-chat/src/core/history/memoryFiles.ts');
  const { memoryFileKey } = await import('/web-rtc-chat/src/core/history/memoryFileKey.ts');

  for (const [i, file] of list.entries()) {
    const content = file.bytes ? new Uint8Array(file.bytes) : new TextEncoder().encode(file.text);
    const blob = new Blob([content], { type: file.mime });
    const id = `p.${file.name}`;

    memoryFiles.set(memoryFileKey('friend', id), blob);
    store.dispatch(chat.fileAdded({ key: 'friend', file: {
      id,
      from: 'peer',
      name: file.name,
      size: blob.size,
      mime: file.mime,
      url: null,
      transferred: 0,
      status: 0,
      at: Date.now() - (list.length - i) * 1000,
    } }));
    store.dispatch(chat.fileCompleted({ key: 'friend', id, url: URL.createObjectURL(blob) }));
  }
}, files);

const bubbleOf = (page, name) => page.locator(`[data-id="p.${name}"]`);

// A tap (or click) on the bubble beside the file: the middle of its bottom edge, in its padding, away from the file
// and from the rounded corners; `top`: near its top end corner, beside the name (an open menu covers the bottom).
const beside = async (bubble, how = 'click', top = false) => {
  const box = await bubble.boundingBox();

  await bubble[how]({ position: top ? { x: box.width - 16, y: 6 } : { x: box.width / 2, y: box.height - 4 } });
};

const menuItems = page => page.locator('[role="menu"] > [role="menuitem"]').allTextContents();

const FILE_MENU = 'Open,Download,Reply,Forward,Pin,Select,Delete';

// What a tab shows: its address and type, or the player in it and what that has read of the file.
const shownIn = tab => tab.evaluate(() => {
  const player = document.querySelector('[data-player] :is(video, audio)');

  return player
    ? { player: player.tagName, seconds: player.readyState && player.duration, title: document.title }
    : { type: document.contentType };
}).catch(() => ({}));

// What tapping the file does: a new tab (see shownIn) or a download (its name and bytes), or nothing. A tab that
// closes by itself had a file this browser can't play, which is downloaded instead.
// `within`: how long it may take; `shows`: how long the tab may take to have the file.
const outcome = async (page, act, { within = 5000, shows = 5000 } = {}) => {
  let tab;
  let saved;

  const onTab = (opened) => {
    tab = opened;
  };

  const onDownload = (download) => {
    saved = download;
  };

  page.context().on('page', onTab);
  page.on('download', onDownload);
  await act();
  await soon(() => tab ?? saved, within);
  // Only one of the two: the other would come at about the same time.
  await pause(300);

  if (tab) {
    await soon(async () => tab.isClosed() || tab.url().startsWith('blob:') || (await shownIn(tab)).seconds, shows);
  }

  if (tab?.isClosed()) {
    await soon(() => saved, within);
  }

  page.context().off('page', onTab);
  page.off('download', onDownload);

  if (tab && !tab.isClosed()) {
    const url = tab.url();
    const shown = await shownIn(tab);

    await tab.close();

    return { tab: url, ...shown };
  }

  if (saved) {
    const path = await saved.path();

    return { download: saved.suggestedFilename(), hash: path ? sha(readFileSync(path)) : null };
  }

  return {};
};

const start = async (type, options) => {
  const { browser, page } = await newUser(type, type.name(), {
    acceptDownloads: true,
    locale: 'en-GB',
    // Without animations a picture is a still copy, not an img (see ui/Picture).
    reducedMotion: 'no-preference',
    ...options,
  });

  await addContact(page, { id: 'friend', name: 'Friend' });
  await receive(page, FILES);
  await page.getByRole('button', { name: /^Friend/ }).first().click();
  await bubbleOf(page, 'data.bin').waitFor();

  return { browser, page };
};

const computer = async (type) => {
  const name = type.name();

  section(`${name}, a computer`);

  const { browser, page } = await start(type, { viewport: WIDE, deviceScaleFactor: SHOTS ? 2 : 1 });

  check('no download button on the bubble', await page.locator('a[download]').count() === 0);

  for (const file of FILES) {
    // Browsers without a window download a PDF rather than showing it: its tab stays empty.
    const pdf = file.name === 'report.pdf';

    const result = await outcome(
      page,
      () => page.getByRole('button', { name: file.name, exact: true }).click(),
      { shows: pdf ? 500 : 5000 },
    );

    if (file.plays) {
      check(
        `${file.name}: tapping it plays it in a tab (${JSON.stringify(result)})`,
        result.player === file.plays && result.seconds > 0.4 && result.title === file.name,
      );
    } else if (file.opens) {
      const shown = pdf ? result.tab !== undefined : result.tab?.startsWith('blob:');

      check(`${file.name}: tapping it opens a tab (${JSON.stringify(result)})`, shown);

      if (result.type && !pdf) {
        check(`${file.name}: shown as ${file.mime}`, result.type === file.mime);
      }
    } else {
      check(`${file.name}: tapping it downloads it (${JSON.stringify(result)})`, result.download === file.name);
      check(`${file.name}: the same bytes`, result.hash === sha(bytesOf(file)));
    }
  }

  check('nothing a sender wrote ran in the app', !(await page.evaluate(() => window.__attacked)));

  const picture = await outcome(page, () => bubbleOf(page, 'photo.png').locator('img').click());

  check('tapping the picture opens it too', picture.tab?.startsWith('blob:'));

  const bubble = bubbleOf(page, 'notes.txt');

  await beside(bubble);
  await page.getByRole('menu').waitFor({ timeout: 3000 }).catch(() => undefined);

  const items = await menuItems(page);

  check(`the bubble beside the file opens its menu (${items.join(', ')})`, items.join() === FILE_MENU);
  await shot(page, `file-menu-${name}`);
  await beside(bubble, 'click', true);
  check('tapping it again closes it', await page.getByRole('menu').count() === 0);

  await beside(bubble);
  await page.getByRole('menu').waitFor({ timeout: 3000 }).catch(() => undefined);

  const meanwhile = await outcome(page, () => page.getByRole('button', { name: 'notes.txt', exact: true }).click());

  check('tapping the file while its menu is open opens it', meanwhile.download === 'notes.txt');
  check('and closes the menu', await page.getByRole('menu').count() === 0);

  const download = await outcome(page, async () => {
    await bubbleOf(page, 'photo.png').click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Download' }).click();
  });

  check('the right button opens it too; Download saves the file', download.download === 'photo.png');
  check('with its bytes', download.hash === sha(PNG));

  const opened = await outcome(page, async () => {
    await beside(bubbleOf(page, 'photo.png'));
    await page.getByRole('menuitem', { name: 'Open' }).click();
  });

  check('Open opens it', opened.tab?.startsWith('blob:'));

  const html = await outcome(page, async () => {
    await beside(bubbleOf(page, 'page.html'));
    await page.getByRole('menuitem', { name: 'Open' }).click();
  });

  check('Open on an HTML file downloads it', html.download === 'page.html');

  await beside(bubbleOf(page, 'notes.txt'));
  await page.getByRole('menuitem', { name: 'Reply' }).click();

  const replying = await page.evaluate(async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');

    return store.getState().ui.replying.friend?.id;
  });

  check('Reply starts a reply', replying === 'p.notes.txt');

  // Beside its play button.
  await bubbleOf(page, 'clip.mp4').locator('video').click({ position: { x: 12, y: 12 } });
  // A tap's menu waits for a second tap first (see doubleTaps).
  await pause(700);
  check('playing a video doesn\'t open the menu', await page.getByRole('menu').count() === 0);

  await beside(bubbleOf(page, 'data.bin'));
  await page.getByRole('menuitem', { name: 'Delete', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await bubbleOf(page, 'data.bin').waitFor({ state: 'detached', timeout: 3000 }).catch(() => undefined);
  check('Delete deletes it', await bubbleOf(page, 'data.bin').count() === 0);

  await browser.close();
};

const phone = async (label, type, device) => {
  section(label);

  const { browser, page } = await start(type, device);
  const bubble = bubbleOf(page, 'notes.txt');

  await beside(bubble, 'tap');
  await page.getByRole('menu').waitFor({ timeout: 3000 }).catch(() => undefined);
  check('a tap beside the file opens the menu', (await menuItems(page)).join() === FILE_MENU);
  await shot(page, `file-menu-${label}`);
  await beside(bubble, 'tap', true);
  check('another closes it', await page.getByRole('menu').count() === 0);

  const result = await outcome(page, () => page.getByRole('button', { name: 'photo.png', exact: true }).tap());

  check(`a tap on the file opens it (${JSON.stringify(result)})`, result.tab?.startsWith('blob:'));
  // A tap's menu waits for a second tap first (see doubleTaps).
  await pause(700);
  check('and no menu', await page.getByRole('menu').count() === 0);

  // A finger held still on the picture (pointer events as a touch screen sends them): the menu, and nothing opened.
  const held = await outcome(page, () => bubbleOf(page, 'photo.png').locator('img').evaluate(async (element) => {
    const box = element.getBoundingClientRect();
    const at = { bubbles: true, pointerType: 'touch', clientX: box.x + 10, clientY: box.y + 10, isPrimary: true };

    element.dispatchEvent(new PointerEvent('pointerdown', at));
    await new Promise(resolve => setTimeout(resolve, 700));
    element.dispatchEvent(new PointerEvent('pointerup', at));
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  }), { within: 1000 });

  check(`a long press opens the menu, not the file (${JSON.stringify(held)})`, !held.tab && !held.download
  && (await menuItems(page)).join() === FILE_MENU);

  await browser.close();
};

await runParts({
  chromium: () => computer(chromium),
  firefox: () => computer(firefox),
  webkit: () => computer(webkit),
  iphone: () => phone('iphone', webkit, devices['iPhone 13']),
  android: () => phone('android', chromium, devices['Pixel 7']),
});
