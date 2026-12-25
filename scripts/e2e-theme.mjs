// The app's look, in Chromium, Firefox and WebKit: the device's (light or dark, higher contrast, animations) followed
// from the first paint and as it changes; Settings, Appearance: theme, higher contrast and animations chosen, shown at
// once, kept after a reload with no other theme painted first, whatever the device; System again leaving nothing
// saved; the app's colour, a ready one or any from the browser's picker: exactly it on a button with words that can be
// read, a shade of it with higher contrast, there from the first paint, gone with the app's own again; a call always
// dark; Delete everything and a temporary identity leaving nothing; with animations off windows open at once and a GIF
// in a chat stands still; the names there are in a forced palette (Windows' high contrast).
//   npm run e2e -- theme [--shots=folder]
import { chromium, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { SHOTS } from './lib/shots.mjs';
import { createIdentity } from './lib/createIdentity.mjs';
import { runParts } from './lib/runParts.mjs';
import { soon } from './lib/soon.mjs';
import { report } from './report.mjs';

const KEY = 'web-rtc-chat:theme';

const { check, note, section } = report;

const shot = async (page, name) => {
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/theme-${name}.png` });
  }
};

const theme = page => page.evaluate(() => document.documentElement.dataset.theme);

const motion = page => page.evaluate(() => document.documentElement.dataset.motion);

const saved = page => page.evaluate(key => localStorage.getItem(key), KEY);

// How light the page is behind everything, 0 to 255, and the phone's bars around it, which should match the top bar.
const drawn = page => page.evaluate(() => {
  const light = color => /[\d.]+/g[Symbol.match](color).slice(0, 3).reduce((sum, part) => sum + Number(part), 0) / 3;

  const probe = document.createElement('i');

  probe.style.color = 'var(--surface-panel)';
  document.body.append(probe);

  const panel = getComputedStyle(probe).color;

  probe.style.color = document.querySelector('meta[name="theme-color"]').content;

  const bars = getComputedStyle(probe).color;

  probe.remove();

  return { light: light(getComputedStyle(document.body).backgroundColor), same: panel === bars };
});

const is = async (page, name, what) => {
  await page.waitForFunction(look => document.documentElement.dataset.theme === look, name, { timeout: 3000 })
    .catch(() => undefined);

  const shown = await theme(page);
  const { light, same } = await drawn(page);

  check(shown === name, `${what}: ${name} (${shown})`);
  check(name.startsWith('dark') ? light < 60 : light > 200, `${what}: drawn so (${Math.round(light)})`);
  check(same, `${what}: the browser's own bars in the top bar's colour`);
};

// The Add contact button: its colour and its words', and the line around it, if it has one.
const button = page => page.getByRole('button', { name: 'Add contact' }).evaluate((element) => {
  const { backgroundColor, color, borderTopColor } = getComputedStyle(element);

  return { back: backgroundColor, words: color, line: borderTopColor !== 'rgba(0, 0, 0, 0)' };
});

const WHITE = 'rgb(255, 255, 255)';
const BLACK = 'rgb(0, 0, 0)';
const PINK = 'rgb(216, 27, 96)';
const YELLOW = 'rgb(255, 214, 10)';
const OWN = 'rgb(63, 96, 222)';

// The button once its colour is as wanted (it fades into it), or as it is after three seconds.
const buttonOnce = async (page, wanted) => {
  await soon(async () => wanted((await button(page)).back), 3000);

  return button(page);
};

// The app's colour, on a light device, with Settings closed before and after.
const colour = async (page, name) => {
  const open = async () => {
    await openAppearance(page);

    return page.getByRole('group', { name: 'Colour' });
  };

  const close = () => page.keyboard.press('Escape').then(() => page.keyboard.press('Escape'));

  const own = await button(page);

  let group = await open();

  check(await group.getByLabel('Blue').isChecked(), 'the app\'s own blue at first');
  await group.getByLabel('Pink').check();

  const pink = await buttonOnce(page, back => back === PINK);

  check(
    pink.back === PINK && pink.words === WHITE && !pink.line,
    `Pink: on the button, with white words (${JSON.stringify(pink)})`,
  );
  await is(page, 'light', 'in pink');
  await shot(page, `${name}-window-pink`);

  await group.getByLabel('Any colour').fill('#ffd60a');

  const yellow = await buttonOnce(page, back => back === YELLOW);

  check(
    yellow.back === YELLOW && yellow.words === BLACK && yellow.line,
    `any colour: exactly it, with black words and a line around it (${JSON.stringify(yellow)})`,
  );
  check(await group.getByRole('radio', { checked: true }).count() === 0, 'none of the ready ones is chosen');
  await shot(page, `${name}-window-yellow`);
  await page.getByRole('group', { name: 'Higher contrast' }).getByLabel('On').check();

  const strong = await buttonOnce(page, back => back !== YELLOW);

  check(
    strong.back !== YELLOW && strong.words === WHITE,
    `with higher contrast a shade of it (${JSON.stringify(strong)})`,
  );
  await page.getByRole('group', { name: 'Higher contrast' }).getByLabel('Off').check();
  await close();
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).waitFor();
  check((await button(page)).back === YELLOW, 'kept after a reload');
  check(await page.evaluate(() => window.colouredEarly), 'and there before the app\'s code');

  if (name === 'chromium') {
    await page.emulateMedia({ forcedColors: 'active' });
    check(
      (await buttonOnce(page, back => back !== YELLOW)).back !== YELLOW,
      'a palette forced by the system stays the system\'s',
    );
    await page.emulateMedia({ forcedColors: 'none' });
  }

  group = await open();
  await group.getByLabel('Blue').check();

  const again = await buttonOnce(page, back => back === OWN);

  check(JSON.stringify(again) === JSON.stringify(own), 'Blue again: as it was');
  check(!(await saved(page) ?? '').includes('#'), 'and no colour saved');
  await close();
};

// Two frames, red and blue, over and over: 8 x 8 pixels.
const GIF = Buffer.from([
  'R0lGODlhCAAIAIAAAP8AAAAA/yH/C05FVFNDQVBFMi4wAwEAAAAh+QQECgAAACwAAAAACAAIAAACJQQIECBAgAABAgQIECBAgAAB',
  'AgQIECBAgAABAgQIECBAgAABAgUAIfkEBAoAAAAsAAAAAAgACAAAAiVMmDBhwoQJEyZMmDBhwoQJEyZMmDBhwoQJEyZMmDBhwoQJ',
  'EyYFADs=',
].join(''), 'base64');

// Turned on or off, as the page says it, and for real: how long what fades or slides in takes.
const moves = async (page, on, what) => {
  const value = on ? 'on' : 'off';

  await page.waitForFunction(is => document.documentElement.dataset.motion === is, value, { timeout: 3000 })
    .catch(() => undefined);

  const slow = await page.evaluate(() => (
    getComputedStyle(document.documentElement).getPropertyValue('--motion-slow').trim()));

  check(await motion(page) === value, `${what}: animations ${value}`);
  check((parseFloat(slow) > 0) === on, `${what}: they take ${slow}`);
};

const openAppearance = async (page) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: /^Appearance/ }).click();

  return {
    colours: page.getByRole('group', { name: 'Theme' }),
    contrast: page.getByRole('group', { name: 'Higher contrast' }),
    animations: page.getByRole('group', { name: 'Animations' }),
  };
};

// The device's settings changed together. Playwright changes them one by one, and its Firefox doesn't tell the page
// about the contrast: so light or dark comes last, and must be another than before.
const deviceHas = async (page, { colorScheme, ...others }) => {
  await page.emulateMedia(others);
  await page.emulateMedia({ colorScheme });
};

const run = async (type) => {
  const name = type.name();

  section(name);

  const browser = await type.launch();

  try {
    const context = await browser.newContext({
      viewport: { width: 1000, height: 720 },
      locale: 'en-GB',
      colorScheme: 'dark',
    });

    // Every theme the page has had, from its very first one.
    await context.addInitScript(() => {
      window.looks = [];
      new MutationObserver(() => {
        const look = document.documentElement?.dataset.theme;

        if (look && look !== window.looks.at(-1)) {
          window.looks.push(look);
        }
      }).observe(document, { attributes: true, childList: true, subtree: true, attributeFilter: ['data-theme'] });
      // The page is read, and its scripts (the app) come next.
      document.addEventListener('readystatechange', () => {
        window.colouredEarly ??= Boolean(document.getElementById('colors')?.textContent);
      });
    });

    const page = await context.newPage();

    page.on('pageerror', err => note(`[page error] ${err.message}`));
    await page.goto(APP_URL);
    await page.getByText('No protection', { exact: true }).waitFor();
    await is(page, 'dark', 'a dark device');
    await page.emulateMedia({ colorScheme: 'light' });
    await is(page, 'light', 'the device turned light, on the first screen');
    await deviceHas(page, { colorScheme: 'dark', contrast: 'more' });
    await is(page, 'dark-contrast', 'the device asking for more contrast, dark');
    await deviceHas(page, { colorScheme: 'light', contrast: 'more' });
    await is(page, 'light-contrast', 'and light');
    await deviceHas(page, { colorScheme: 'dark', contrast: 'no-preference' });
    await is(page, 'dark', 'and no longer');
    await moves(page, true, 'a device that says nothing about animations');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await moves(page, false, 'the device asking for fewer');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await moves(page, true, 'and no longer');
    await deviceHas(page, { colorScheme: 'light', contrast: 'no-preference' });
    await createIdentity(page);

    const { colours, contrast, animations } = await openAppearance(page);

    check(await colours.getByLabel('System').isChecked(), 'System at first');
    check(await contrast.getByLabel('System').isChecked(), 'the contrast too');
    check(await animations.getByLabel('System').isChecked(), 'and the animations');
    check(await saved(page) === null, 'nothing saved until something is chosen');
    await colours.getByLabel('Dark').check();
    await is(page, 'dark', 'Dark chosen on a light device');
    await shot(page, `${name}-window-dark`);
    await contrast.getByLabel('On').check();
    await is(page, 'dark-contrast', 'with higher contrast');
    await shot(page, `${name}-window-dark-contrast`);
    await animations.getByLabel('Off').check();
    await moves(page, false, 'Off chosen');
    await page.getByRole('button', { name: 'Back' }).click();
    check(await page.getByRole('button', { name: /^Appearance/ }).innerText().then(text => text.includes('Dark')), 'Settings says which one');

    await page.reload();
    await page.getByRole('button', { name: 'Settings', exact: true }).waitFor();
    await is(page, 'dark-contrast', 'kept after a reload');
    await moves(page, false, 'kept too');

    const looks = await page.evaluate(() => window.looks);

    check(looks.length === 1 && looks[0] === 'dark-contrast', `and no other painted first (${looks.join(', ')})`);

    const again = await openAppearance(page);

    await again.colours.getByLabel('Light').check();
    await again.contrast.getByLabel('Off').check();
    await again.animations.getByLabel('On').check();
    await deviceHas(page, { colorScheme: 'dark', contrast: 'more', reducedMotion: 'reduce' });
    await page.waitForTimeout(300);
    await is(page, 'light', 'Light and Off chosen: the device no longer matters');
    await moves(page, true, 'On chosen, also on a device asking for fewer');
    await shot(page, `${name}-window-light`);

    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await colour(page, name);

    // A call is dark in any theme, also around the videos.
    await page.evaluate(async () => {
      const { store } = await import('/web-rtc-chat/src/store/store.ts');
      const { callStarted } = await import('/web-rtc-chat/src/store/call/callSlice.ts');
      const { conversationSelected } = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');
      const { connected } = await import('/web-rtc-chat/src/store/manual/manualSlice.ts');

      store.dispatch(conversationSelected('manual'));
      store.dispatch(connected([]));
      store.dispatch(callStarted({ key: 'manual', video: true, status: 1 }));
    });
    await page.getByRole('button', { name: 'End', exact: true }).waitFor();
    check(await page.getByRole('button', { name: 'End', exact: true }).evaluate(button => (
      button.closest('[data-theme]').dataset.theme)) === 'dark', 'a call is dark in the light theme');
    await shot(page, `${name}-call`);
    await page.reload();

    const last = await openAppearance(page);

    await last.colours.getByLabel('System').check();
    await last.contrast.getByLabel('System').check();
    await last.animations.getByLabel('System').check();
    await is(page, 'dark-contrast', 'System again: as the device is');
    await moves(page, false, 'System again');
    check(await saved(page) === null, 'and nothing left saved');

    // The device asks for fewer animations here: a picture that moves stands still in a chat, and moves again with
    // them.
    await page.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Notes', exact: true }).click();
    await page.locator('[class*="_pane_"] input[type="file"]').first().setInputFiles({
      name: 'moving.gif',
      mimeType: 'image/gif',
      buffer: GIF,
    });

    const files = page.getByRole('dialog');

    const sliding = await files.evaluate(box => box.getAnimations({ subtree: true }).length);

    check(sliding === 0, 'a window opens without sliding in');
    await files.getByRole('button', { name: 'Send' }).click();
    await files.waitFor({ state: 'detached' });

    const still = page.locator('[class*="_pane_"] canvas');
    const moving = page.locator('[class*="_pane_"] img');

    await still.waitFor();
    await page.waitForFunction(() => document.querySelector('[class*="_pane_"] canvas')?.width > 0);
    check(await still.count() === 1 && await moving.count() === 0, 'a GIF stands still, its first frame drawn');
    await deviceHas(page, { colorScheme: 'dark', contrast: 'more', reducedMotion: 'no-preference' });
    await moving.waitFor();
    check(await still.count() === 0, 'and moves with animations on');

    // Delete everything: the next identity starts as the device is set.
    await (await openAppearance(page)).colours.getByLabel('Light').check();
    check(await saved(page) !== null, 'a choice is saved');
    await page.evaluate(async () => {
      const { resetIdentity } = await import('/web-rtc-chat/src/core/identity/resetIdentity.ts');

      await resetIdentity();
    });
    check(await saved(page) === null, 'Delete everything takes it');
    await page.reload();
    await createIdentity(page, { protection: 'Temporary' });

    const temporary = await openAppearance(page);

    await temporary.colours.getByLabel('Light').check();
    await is(page, 'light-contrast', 'chosen in a temporary identity');
    check(await saved(page) === null, 'and saved nowhere');
  } finally {
    await browser.close();
  }

  note(`${name} done`);
};

await runParts({
  chromium: () => run(chromium),
  firefox: () => run(firefox),
  webkit: () => run(webkit),
});
