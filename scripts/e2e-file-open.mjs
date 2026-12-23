// A file's bubble: tapping the file (its icon, name or picture) opens it in a new tab when the browser shows that type
// itself (pictures but SVG, video, audio, PDF), and downloads anything else, so a received HTML or SVG never runs in
// the app's origin; tapping the rest of the bubble (or the right button, or a long press) opens its menu: Open,
// Download, Reply, Forward, Delete. Playing a video doesn't open the menu. In Chromium, Firefox and WebKit, and
// as a phone. It reaches into the app's modules, which only the dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-file-open.mjs [screenshot folder]
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium, devices, firefox, webkit } from 'playwright';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2];
const WIDE = { width: 1000, height: 760 };

const { finish, note, section } = report;

const check = (what, ok) => report.check(ok, what);

const shot = async (page, name) => {
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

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

const FILES = [
  { name: 'photo.png', mime: 'image/png', bytes: [...PNG], opens: true },
  { name: 'report.pdf', mime: 'application/pdf', text: PDF, opens: true },
  { name: 'clip.mp4', mime: 'video/mp4', text: 'not really a video', opens: true },
  { name: 'page.html', mime: 'text/html', text: ATTACK, opens: false },
  { name: 'drawing.svg', mime: 'image/svg+xml', text: SVG, opens: false },
  { name: 'notes.txt', mime: 'text/plain', text: 'Some notes', opens: false },
  { name: 'data.bin', mime: 'application/octet-stream', text: 'binary', opens: false },
];

const sha = bytes => createHash('sha256').update(bytes).digest('hex');

const bytesOf = file => (file.bytes ? Buffer.from(file.bytes) : Buffer.from(file.text));

const addContact = page => page.evaluate(async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set('friend', key);
  store.dispatch(contactAdded({
    id: 'friend',
    name: 'Friend',
    favourite: false,
    blocked: false,
    archived: false,
    verified: false,
    safety: 'test',
    identity: 'x',
    myKey: key.publicKey,
    secrets: ['f'.repeat(43)],
    sendSecret: 'f'.repeat(43),
    lastConnected: null,
  }));
});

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

// What tapping the file does: a new tab (its address and type) or a download (its name and bytes), or nothing.
const outcome = async (page, act) => {
  const popup = page.context().waitForEvent('page', { timeout: 5000 }).catch(() => null);
  const download = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);

  await act();

  const [tab, saved] = await Promise.all([popup, download]);

  if (tab) {
    await tab.waitForURL(/^blob:/, { timeout: 5000 }).catch(() => undefined);

    const url = tab.url();
    const type = await tab.evaluate(() => document.contentType).catch(() => null);

    await tab.close();

    return { tab: url, type };
  }

  if (saved) {
    const path = await saved.path();

    return { download: saved.suggestedFilename(), hash: path ? sha(readFileSync(path)) : null };
  }

  return {};
};

const start = async (type, options) => {
  const browser = await type.launch();
  const context = await browser.newContext({ acceptDownloads: true, locale: 'en-GB', ...options });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[page error] ${err.message}`));
  await page.goto(URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  await addContact(page);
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
    const result = await outcome(page, () => page.getByRole('button', { name: file.name, exact: true }).click());

    if (file.opens) {
      // Headless Chromium downloads a PDF rather than showing it: its tab stays empty.
      const shown = file.name === 'report.pdf' ? result.tab !== undefined : result.tab?.startsWith('blob:');

      check(`${file.name}: tapping it opens a tab (${JSON.stringify(result)})`, shown);

      if (result.type && file.name !== 'report.pdf') {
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

  await bubbleOf(page, 'clip.mp4').locator('video').click();
  // A tap's menu waits for a second tap first (see doubleTaps).
  await new Promise(resolve => setTimeout(resolve, 700));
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
  await new Promise(resolve => setTimeout(resolve, 700));
  check('and no menu', await page.getByRole('menu').count() === 0);

  // A finger held still on the picture (pointer events as a touch screen sends them): the menu, and nothing opened.
  const held = await outcome(page, () => bubbleOf(page, 'photo.png').locator('img').evaluate(async (element) => {
    const box = element.getBoundingClientRect();
    const at = { bubbles: true, pointerType: 'touch', clientX: box.x + 10, clientY: box.y + 10, isPrimary: true };

    element.dispatchEvent(new PointerEvent('pointerdown', at));
    await new Promise(resolve => setTimeout(resolve, 700));
    element.dispatchEvent(new PointerEvent('pointerup', at));
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  }));

  check(`a long press opens the menu, not the file (${JSON.stringify(held)})`, !held.tab && !held.download
  && (await menuItems(page)).join() === FILE_MENU);

  await browser.close();
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

try {
  for (const type of [chromium, firefox, webkit]) {
    await computer(type);
  }

  await phone('iphone', webkit, devices['iPhone 13']);
  await phone('android', chromium, devices['Pixel 7']);
} catch (err) {
  report.fail(`crashed: ${err.stack ?? err.message}`);
}

finish();
