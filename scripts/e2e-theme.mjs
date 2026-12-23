// The themes, in Chromium, Firefox and WebKit: the device's (light or dark, higher contrast) followed from the first
// paint and as it changes; Settings, Theme: light or dark and higher contrast chosen, shown at once, kept after a
// reload with no other theme painted first, whatever the device; Automatic again leaving nothing saved; a call always
// dark; Delete everything and a temporary identity leaving nothing. It reaches into the app's modules, which only the
// dev server serves, so run it against that:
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

const createIdentity = async (page, title) => {
  await page.getByText(title, { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).waitFor();
};

const openTheme = async (page) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: /^Theme/ }).click();

  return {
    colours: page.getByRole('group', { name: 'Light or dark' }),
    contrast: page.getByRole('group', { name: 'Higher contrast' }),
  };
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
    // Light and dark change each time: Playwright's Firefox doesn't tell the page when only the contrast does.
    await page.emulateMedia({ colorScheme: 'dark', contrast: 'more' });
    await is(page, 'dark-contrast', 'the device asking for more contrast, dark');
    await page.emulateMedia({ colorScheme: 'light', contrast: 'more' });
    await is(page, 'light-contrast', 'and light');
    await page.emulateMedia({ colorScheme: 'dark', contrast: 'no-preference' });
    await is(page, 'dark', 'and no longer');
    await page.emulateMedia({ colorScheme: 'light', contrast: 'no-preference' });
    await createIdentity(page, 'No protection');

    const { colours, contrast } = await openTheme(page);

    check(await colours.getByLabel('Automatic').isChecked(), 'Automatic at first');
    check(await contrast.getByLabel('Automatic').isChecked(), 'the contrast too');
    check(await saved(page) === null, 'nothing saved until something is chosen');
    await colours.getByLabel('Dark').check();
    await is(page, 'dark', 'Dark chosen on a light device');
    await shot(page, `${name}-window-dark`);
    await contrast.getByLabel('On').check();
    await is(page, 'dark-contrast', 'with higher contrast');
    await shot(page, `${name}-window-dark-contrast`);
    await page.getByRole('button', { name: 'Back' }).click();
    check(await page.getByRole('button', { name: /^Theme/ }).innerText().then(text => text.includes('Dark')), 'Settings says which one');

    await page.reload();
    await page.getByRole('button', { name: 'Settings', exact: true }).waitFor();
    await is(page, 'dark-contrast', 'kept after a reload');

    const looks = await page.evaluate(() => window.looks);

    check(looks.length === 1 && looks[0] === 'dark-contrast', `and no other painted first (${looks.join(', ')})`);

    const again = await openTheme(page);

    await again.colours.getByLabel('Light').check();
    await again.contrast.getByLabel('Off').check();
    await page.emulateMedia({ colorScheme: 'dark', contrast: 'more' });
    await page.waitForTimeout(300);
    await is(page, 'light', 'Light and Off chosen: the device no longer matters');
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
    await page.getByRole('button', { name: 'Hang up' }).waitFor();
    check(await page.getByRole('button', { name: 'Hang up' }).evaluate(button => (
      button.closest('[data-theme]').dataset.theme)) === 'dark', 'a call is dark in the light theme');
    await shot(page, `${name}-call`);
    await page.reload();

    const last = await openTheme(page);

    await last.colours.getByLabel('Automatic').check();
    await last.contrast.getByLabel('Automatic').check();
    await is(page, 'dark-contrast', 'Automatic again: as the device is');
    check(await saved(page) === null, 'and nothing left saved');

    // Delete everything: the next identity starts as the device is set.
    await last.colours.getByLabel('Light').check();
    check(await saved(page) !== null, 'a choice is saved');
    await page.evaluate(async () => {
      const { resetIdentity } = await import('/web-rtc-chat/src/core/identity/resetIdentity.ts');

      await resetIdentity();
    });
    check(await saved(page) === null, 'Delete everything takes it');
    await page.reload();
    await createIdentity(page, 'Temporary');

    const temporary = await openTheme(page);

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
