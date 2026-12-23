// The app's look, in Chromium, Firefox and WebKit: the device's (light or dark, higher contrast, animations) followed
// from the first paint and as it changes; Settings, Appearance: theme, higher contrast and animations chosen, shown at
// once, kept after a reload with no other theme painted first, whatever the device; System again leaving nothing
// saved; a call always dark; Delete everything and a temporary identity leaving nothing; with animations off windows
// open at once and a GIF in a chat stands still; the names there are in a forced palette (Windows' high contrast). It
// reaches into the app's modules, which only the dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-theme.mjs [screenshot folder]
// ENGINE=chromium (or firefox, webkit) runs one browser.
import { mkdirSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const SHOTS = process.argv[2];
const KEY = 'web-rtc-chat:theme';

const { check, finish, note, section } = report;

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

// Two frames, red and blue, over and over: 8 x 8 pixels.
const GIF = Buffer.from([
  'R0lGODlhCAAIAIAAAP8AAAAA/yH/C05FVFNDQVBFMi4wAwEAAAAh+QQECgAAACwAAAAACAAIAAACJQQIECBAgAABAgQIECBAgAAB',
  'AgQIECBAgAABAgQIECBAgAABAgUAIfkEBAoAAAAsAAAAAAgACAAAAiVMmDBhwoQJEyZMmDBhwoQJEyZMmDBhwoQJEyZMmDBhwoQJ',
  'EyYFADs=',
].join(''), 'base64');

const createIdentity = async (page, title) => {
  await page.getByText(title, { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).waitFor();
};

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
    });

    const page = await context.newPage();

    page.on('pageerror', err => note(`[page error] ${err.message}`));
    await page.goto(URL);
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
    await createIdentity(page, 'No protection');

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

    // A call is dark in any theme, also around the videos.
    await page.keyboard.press('Escape');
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
    await createIdentity(page, 'Temporary');

    const temporary = await openAppearance(page);

    await temporary.colours.getByLabel('Light').check();
    await is(page, 'light-contrast', 'chosen in a temporary identity');
    check(await saved(page) === null, 'and saved nowhere');
  } finally {
    await browser.close();
  }

  note(`${name} done`);
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

for (const type of [chromium, firefox, webkit].filter(one => [undefined, one.name()].includes(process.env.ENGINE))) {
  await run(type);
}

finish();
