// Photos sent smaller. `own` (Chromium, Firefox, WebKit; in Notes): the Send files window's Smaller and Original, shown
// only with photos that aren't small already, kept for the next time and after a reload; what each file becomes: a
// photo smaller, turned the way it is shown and without the place it was taken at, one that moves, is see-through or
// is small already as it is; made in a worker, saved as the copy only. `pair` (Chromium with Chromium and with
// WebKit): a photo sent before its smaller copy is made, shown on both sides with its place kept, taken back, sent as
// it is. `drawn`: the window and such a bubble on phones, a computer, in Arabic and with text twice as big;
// screenshots if a folder is given.
//   npm run e2e -- smaller [--shots=folder]
import { chromium, devices, firefox, webkit } from 'playwright';
import { addContact } from './lib/addContact.mjs';
import { connect } from './lib/connect.mjs';
import { makePhoto } from './lib/makePhoto.mjs';
import { messages } from './lib/messages.mjs';
import { newUser } from './lib/newUser.mjs';
import { run } from './lib/run.mjs';
import { runParts } from './lib/runParts.mjs';
import { saveHistory } from './lib/saveHistory.mjs';
import { shot } from './lib/shot.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { report } from './report.mjs';

const { check, section } = report;

const WIDE = { width: 1000, height: 800 };
// As saved (see FileStatus).
const DONE = 1;
const NOTES = 'notes';

const choose = (page, files) => page.locator('form input[type=file]').setInputFiles(files);

const sendWindow = page => page.getByRole('dialog');

const option = (page, name) => sendWindow(page).getByRole('radio', { name, exact: true });

const rowOf = (page, name) => sendWindow(page).locator('li').filter({ hasText: name });

// The smaller copies are all made: no row says it is still at it.
const settled = page => waitFor('every copy made', 30, async () => (
  !(await sendWindow(page).locator('ul').innerText()).includes('being made')
));

const close = async (page) => {
  await page.keyboard.press('Escape');
  await sendWindow(page).waitFor({ state: 'hidden' });
};

const openNotes = async (page) => {
  await page.getByRole('button', { name: /^Notes/ }).first().click();
  await page.locator('form textarea').waitFor();
};

const byId = async (page, key, id) => (await messages(page, key)).find(message => message.id === id);

// The newest file with this name, once it is all here.
const doneFile = async (page, key, name) => {
  const find = async () => (await messages(page, key)).findLast(message => message.name === name);

  await waitFor(`${name} done`, 10, async () => {
    const file = await find();

    return file?.status === DONE && file.making === undefined;
  });

  return find();
};

// What a chat's file really holds: its size in pixels, the colour in the middle of its top and its bottom edge, and
// whether a place or anything else of the camera's is written in it.
const look = (page, key, file) => run(page, `
  const { loadFileBlob } = await import('/web-rtc-chat/src/core/history/loadFileBlob.ts');
  const blob = await loadFileBlob(a.key, a.file);
  const image = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0);
  const colour = (y) => {
    const [red, , blue] = context.getImageData(image.width / 2 - 200, y, 1, 1).data;
    return red > blue ? 'red' : 'blue';
  };
  const text = new TextDecoder('latin1').decode(await blob.slice(0, 2000).arrayBuffer());
  return { width: image.width, height: image.height, bytes: blob.size, top: colour(20),
    bottom: colour(image.height - 20), camera: text.includes('Exif') };
`, { key, file });

const own = async (type) => {
  const name = type.name();

  section(`On its own: ${name}`);

  const { browser, page } = await newUser(type, name, { device: WIDE });
  const said = [];

  page.on('console', message => said.push(message.text()));

  try {
    await openNotes(page);

    const small = await makePhoto(page, 'small.jpg', { width: 300, height: 200 });
    const files = [
      await makePhoto(page, 'upright.jpg', { turned: true }),
      await makePhoto(page, 'screen.png', { width: 1080, height: 3000 }),
      await makePhoto(page, 'hole.png', { hole: true, width: 1200, height: 900 }),
      await makePhoto(page, 'moves.png', { moves: true, width: 1200, height: 900 }),
      small,
      { name: 'words.txt', mimeType: 'text/plain', buffer: Buffer.from('words '.repeat(100)) },
    ];

    // Nothing to ask without a photo that is big.
    await choose(page, [small, files.at(-1)]);
    await sendWindow(page).waitFor();
    check(await sendWindow(page).getByRole('radiogroup').count() === 0, 'no question for a small photo and a text');
    await close(page);

    await choose(page, files);
    await sendWindow(page).waitFor();
    check(await option(page, 'Smaller').getAttribute('aria-checked') === 'true', 'Smaller is chosen at first');
    await settled(page);
    check(/\(was .*MB\)/.test(await rowOf(page, 'upright.jpg').innerText()), 'a photo says what it becomes and was');
    check((await rowOf(page, 'hole.png').innerText()).includes('stays as it is'), 'a see-through one stays as it is');
    check((await rowOf(page, 'moves.png').innerText()).includes('stays as it is'), 'so does one that moves');
    check(!(await rowOf(page, 'words.txt').innerText()).includes('stays'), 'a text only says its size');
    await sendWindow(page).getByRole('button', { name: 'Send', exact: true }).click();

    const upright = await doneFile(page, NOTES, 'upright.jpg');
    const seen = await look(page, NOTES, upright);

    const bytes = files[0].buffer.length;

    check(upright.size < bytes / 2, `far fewer bytes (${upright.size}, was ${bytes})`);
    check(seen.width === 1200 && seen.height === 1600, `turned upright, 1200 × 1600 (${seen.width} × ${seen.height})`);
    check(seen.top === 'red' && seen.bottom === 'blue', `and the right way up (${seen.top}, ${seen.bottom})`);
    check(upright.frame.width === 1200 && upright.frame.height === 1600, 'its message knows that size');
    check(!seen.camera, 'nothing of what the camera wrote is in it');

    const screen = await doneFile(page, NOTES, 'screen.jpg');

    const { mime, frame } = screen;

    check(mime === 'image/jpeg' && frame.width === 1080 && frame.height === 3000, 'a long screenshot stays sharp');

    for (const file of [files[2], files[3], small]) {
      check((await doneFile(page, NOTES, file.name)).size === file.buffer.length, `${file.name} goes as it is`);
    }

    check(!said.some(text => text.includes('on the page')), 'made in a worker, not on the page');

    // As they are, from now on.
    await choose(page, [files[0]]);
    await option(page, 'Original').click();
    check(!(await rowOf(page, 'upright.jpg').innerText()).includes('was'), 'Original: only its size');
    check((await sendWindow(page).innerText()).includes('Exactly as they are'), 'and what that means');
    await sendWindow(page).getByRole('button', { name: 'Send', exact: true }).click();

    const whole = await doneFile(page, NOTES, 'upright.jpg');

    check(whole.size === files[0].buffer.length, 'the same bytes');
    check((await look(page, NOTES, whole)).camera, 'with what the camera wrote');
    await saveHistory(page);
    await page.reload();
    await openNotes(page);

    const kept = await look(page, NOTES, await doneFile(page, NOTES, 'screen.jpg'));

    check(kept.bytes === screen.size, 'after a reload the copy is there, and only it');
    await choose(page, [files[0]]);
    await sendWindow(page).waitFor();
    check(await option(page, 'Original').getAttribute('aria-checked') === 'true', 'the choice is kept');

    // By keyboard: one Tab stop, the arrows change it.
    await option(page, 'Original').focus();
    await page.keyboard.press('ArrowLeft');
    check(await option(page, 'Smaller').getAttribute('aria-checked') === 'true', 'the arrow keys change it');
  } finally {
    await browser.close();
  }
};

// Copies wait to be made until `letGo`.
const holdCopies = page => page.evaluate(() => {
  const Real = window.Worker;
  const held = [];

  window.Worker = class extends Real {
    postMessage(...parts) {
      held.push(() => super.postMessage(...parts));
    }
  };
  window.letGo = () => {
    window.Worker = Real;
    held.splice(0).forEach(go => go());
  };
});

const letGo = page => page.evaluate(() => window.letGo());

const bubble = (page, id) => page.locator(`[data-id="${id}"]`);

const pair = async (typeB, nameB) => {
  section(`Chromium and ${nameB}`);

  const a = await newUser(chromium, 'A', { device: WIDE });
  const b = await newUser(typeB, nameB, { device: WIDE });

  try {
    await connect(a.page, b.page);
    await addContact(a.page, { id: 'manual', name: 'Peer' });
    await addContact(b.page, { id: 'manual', name: 'Peer' });

    const photo = await makePhoto(a.page, 'beach.jpg', { turned: true });

    await holdCopies(a.page);
    await choose(a.page, [photo]);
    check((await rowOf(a.page, 'beach.jpg').innerText()).includes('being made smaller'), 'the window says it is at it');
    await sendWindow(a.page).getByRole('button', { name: 'Send', exact: true }).click();
    await a.page.locator('form textarea').fill('And this');
    await a.page.locator('form textarea').press('Enter');
    await waitFor('the text', 10, async () => (await messages(b.page)).some(message => message.text === 'And this'));

    const [ours] = (await messages(a.page)).filter(message => message.name);
    const theirs = `p.${ours.id}`;
    const list = (await messages(b.page)).filter(message => message.from === 'peer');

    check(list[0]?.id === theirs && list[1]?.text === 'And this', 'it holds its place before the text');
    check((await bubble(a.page, ours.id).innerText()).includes('Being made smaller'), 'our bubble says so');
    check((await bubble(b.page, theirs).innerText()).includes('Getting ready'), 'theirs that it is coming');
    check(!/\d [KM]B/.test(await bubble(b.page, theirs).innerText()), 'and not how big: nobody knows yet');

    const place = await bubble(b.page, theirs).boundingBox();

    await letGo(a.page);

    const came = await doneFile(b.page, 'manual', 'beach.jpg');
    const seen = await look(b.page, 'manual', came);

    const sent = await byId(a.page, 'manual', ours.id);

    check(came.size === sent.size && came.size < photo.buffer.length / 2, 'the copy came');
    check(seen.width === 1200 && seen.height === 1600 && !seen.camera, 'upright, without the place');

    const after = await bubble(b.page, theirs).boundingBox();

    check(Math.abs(after.height - place.height) < 2, `its bubble stays as big (${place.height}, ${after.height})`);

    // Held back while it is being made.
    await holdCopies(a.page);
    await choose(a.page, [{ ...photo, name: 'second.jpg' }]);
    await sendWindow(a.page).getByRole('button', { name: 'Send', exact: true }).click();
    await waitFor('offered', 10, async () => (await messages(b.page)).some(message => message.name === 'second.jpg'));

    const second = (await messages(a.page)).find(message => message.name === 'second.jpg');

    await bubble(a.page, second.id).click({ button: 'right' });

    const menu = await a.page.getByRole('menuitem').allTextContents();

    check(!menu.includes('Open') && !menu.includes('Forward'), `nothing to open yet (${menu.join(', ')})`);
    await a.page.getByRole('menuitem', { name: 'Don\'t send' }).click();

    const gone = await waitFor('gone', 10, async () => (
      !(await messages(b.page)).some(message => message.name === 'second.jpg')
    ));

    check(gone, 'it goes from their side too');
    await letGo(a.page);
  } finally {
    await a.browser.close();
    await b.browser.close();
  }
};

const drawn = async (label, type, device, { rtl, big } = {}) => {
  section(`Drawn: ${label}`);

  const { browser, page } = await newUser(type, label, { device });

  try {
    await openNotes(page);

    const files = [
      await makePhoto(page, 'IMG_20260712_183011.jpg', { turned: true }),
      await makePhoto(page, 'hole.png', { hole: true, width: 1200, height: 900 }),
    ];

    if (rtl) {
      await run(page, `
        const { setLanguage } = await import('/web-rtc-chat/src/store/thunks/app/setLanguage.ts');
        await store.dispatch(setLanguage('ar'));
      `);
    }

    if (big) {
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
    }

    await choose(page, files);
    await sendWindow(page).waitFor();
    await waitFor('both copies made', 30, async () => {
      const [first] = await sendWindow(page).locator('li').allInnerTexts();

      return /\(/.test(first);
    });
    await shot(page, `smaller-window-${label}`);

    const wide = await page.evaluate(() => {
      const dialog = document.querySelector('dialog[open]');

      return [dialog, ...dialog.querySelectorAll('*')].filter(({ scrollWidth, clientWidth, tagName }) => (
        clientWidth && scrollWidth > clientWidth + 1 && tagName !== 'INPUT')).map(({ className }) => className);
    });

    check(!wide.length, `nothing wider than the window (${wide.join(', ')})`);

    const sizes = await sendWindow(page).getByRole('radio').evaluateAll(all => (
      all.map(one => one.getBoundingClientRect().height)));

    check(sizes.length === 2 && sizes.every(height => height >= 36), `both can be tapped (${sizes.join(', ')})`);
    await holdCopies(page);
    await choose(page, [{ ...files[0], name: 'later.jpg' }]);
    await sendWindow(page).locator('button').last().click();
    await waitFor('in the chat', 10, async () => (await messages(page, NOTES)).some(message => message.making === 0));
    await shot(page, `smaller-bubble-${label}`);
    await letGo(page);
  } finally {
    await browser.close();
  }
};

await runParts({
  'own chromium': () => own(chromium),
  'own firefox': () => own(firefox),
  'own webkit': () => own(webkit),
  'pair chromium': () => pair(chromium, 'Chromium'),
  'pair webkit': () => pair(webkit, 'WebKit'),
  'drawn iphone': () => drawn('iphone', webkit, devices['iPhone 15']),
  'drawn android': () => drawn('android', chromium, devices['Pixel 7']),
  'drawn computer': () => drawn('computer', chromium, WIDE),
  'drawn arabic': () => drawn('arabic', webkit, devices['iPhone 15'], { rtl: true }),
  'drawn big': () => drawn('big', chromium, devices['Pixel 7'], { big: true }),
});
