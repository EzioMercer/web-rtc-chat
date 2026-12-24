// The app's windows (ui/Dialog), which are the browser's own <dialog> opened with showModal(): on top of everything,
// the window itself focused on opening or a field with autoFocus, Tab kept inside, the page behind out of reach,
// focus back on what opened it (not a text field on a phone: no keyboard popping up), Escape, the X, a tap beside
// (not a press that started inside), a window that replaces another (Back, the X closing both, no opening
// animation), a question over a window (no X, only it closes), a second Escape the browser won't let a page stop,
// the backup's progress over a window (nothing closes it), and a window over a full-screen element. In Chromium,
// Firefox and WebKit.
//   npm run e2e -- dialog [--shots=folder]
import { mkdirSync } from 'node:fs';
import { chromium, devices, firefox, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const SHOTS = process.argv[2];
const WIDE = { width: 1000, height: 700 };

const { note, section } = report;

const check = (what, ok) => report.check(ok, what);

const shot = async (page, name) => {
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
  }
};

const addContact = (page, contact) => page.evaluate(async (contact) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { contactAdded } = await import('/web-rtc-chat/src/store/contacts/contactsSlice.ts');
  const { newContactKey } = await import('/web-rtc-chat/src/core/identity/newContactKey.ts');
  const { contactKeys } = await import('/web-rtc-chat/src/core/identity/contactKeys.ts');
  const key = await newContactKey();

  contactKeys.set(contact.id, key);
  store.dispatch(contactAdded({
    favourite: false,
    blocked: false,
    archived: false,
    verified: false,
    safety: 'test',
    identity: 'x',
    myKey: key.publicKey,
    secrets: [contact.id.padEnd(43, 's')],
    sendSecret: contact.id.padEnd(43, 's'),
    lastConnected: null,
    ...contact,
  }));
}, contact);

const backup = (page, running) => page.evaluate(async (running) => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { backupStarted, backupEnded } = await import('/web-rtc-chat/src/store/backup/backupSlice.ts');

  store.dispatch(running ? backupStarted({ title: 'backup.making', total: 100 }) : backupEnded());
}, running);

// What has the focus: its label, text or tag, and whether it is inside the open window named `name`.
const focused = page => page.evaluate(() => {
  const element = document.activeElement;

  return {
    tag: element?.tagName,
    label: element?.getAttribute('aria-label') ?? element?.textContent?.trim().slice(0, 30),
    inDialog: Boolean(element?.closest('dialog[open]')),
  };
});

// The window whose name is given is a modal in the browser's top layer, and what is at the screen's middle is in it.
const onTop = dialog => dialog.evaluate((element) => {
  const middle = document.elementFromPoint(innerWidth / 2, innerHeight / 2);

  return element.matches(':modal') && element.contains(middle);
});

// Clicks the button (found by `selector`) and tells whether the new window's card animates as it appears, in the
// first frames it is there (the opening animation, where the browser has @starting-style; WebKit starts it a frame
// later). The window may come a few frames later, while its code loads.
const opensAnimated = (page, selector) => page.evaluate(selector => new Promise((resolve) => {
  const before = new Set(document.querySelectorAll('dialog'));
  const started = performance.now();
  let frames = 0;

  const look = () => {
    const card = [...document.querySelectorAll('dialog[open]')].find(dialog => !before.has(dialog))?.firstElementChild;

    frames += card ? 1 : 0;

    if (card?.getAnimations().length || frames === 3) {
      resolve(card.getAnimations().length > 0);
    } else if (performance.now() - started > 5000) {
      resolve(null);
    } else {
      requestAnimationFrame(look);
    }
  };

  document.querySelector(selector).focus();
  document.querySelector(selector).click();
  requestAnimationFrame(look);
}), selector);

const openSettings = async (page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Chats and backup' }).waitFor();
};

const run = async (type) => {
  section(type.name());

  const browser = await type.launch();
  const context = await browser.newContext({ viewport: WIDE, locale: 'en-GB', deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await context.newPage();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  const settingsButton = page.getByRole('button', { name: 'Settings' });

  page.on('pageerror', err => note(`[page error] ${err.message}`));
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await settingsButton.waitFor();

  // Opening: on top, the window itself focused (no field to focus), the page behind out of reach.
  check('Settings: the card animates in', await opensAnimated(page, '[aria-label="Settings"]'));
  await settings.waitFor();
  check('Settings: a modal on top', await onTop(settings));
  check('Settings: the window itself has the focus', (await focused(page)).tag === 'DIALOG');
  check('Settings: a button behind it can\'t take the focus', await page.evaluate(() => {
    const behind = [...document.querySelectorAll('button')].find(button => !button.closest('dialog'));

    behind.focus();

    return document.activeElement !== behind;
  }));
  await shot(page, `${type.name()}-settings`);

  let outside = 0;

  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab');

    const now = await focused(page);

    if (!now.inDialog && now.tag !== 'BODY') {
      outside += 1;
    }
  }

  check('Settings: Tab stays inside', outside === 0);

  // Closing: Escape, the X, a tap beside; focus back on the Settings button each time.
  const backOnButton = async () => (await focused(page)).label === 'Settings';

  await page.keyboard.press('Escape');
  check('Escape closes it', !(await settings.count()));
  check('Escape: focus back on the Settings button', await backOnButton());

  await openSettings(page);
  await settings.getByRole('button', { name: 'Close' }).click();
  check('the X closes it', !(await settings.count()));
  check('the X: focus back on the Settings button', await backOnButton());

  await openSettings(page);
  await page.mouse.click(5, 5);
  check('a tap beside closes it', !(await settings.count()));

  await openSettings(page);

  const card = await settings.locator('h2').boundingBox();

  await page.mouse.move(card.x + 10, card.y + 10);
  await page.mouse.down();
  await page.mouse.move(5, 5, { steps: 5 });
  await page.mouse.up();
  check('a press inside let go beside doesn\'t close it', await settings.count() === 1);

  // A window that replaces another: Back returns, Escape too, the X closes both; no opening animation.
  const language = page.getByRole('dialog', { name: 'Language' });
  const languageLink = await settings.getByRole('button', { name: /^Language/ }).evaluate((button) => {
    button.dataset.test = 'language';

    return '[data-test="language"]';
  });

  check('Language: no opening animation', !(await opensAnimated(page, languageLink)));
  await language.waitFor();
  check('Language replaces Settings', !(await settings.count()));
  await language.getByRole('button', { name: 'Back' }).click();
  check('Back returns to Settings', await settings.count() === 1);
  await settings.getByRole('button', { name: /^Language/ }).click();
  await language.waitFor();
  await page.keyboard.press('Escape');
  check('Escape returns to Settings', await settings.count() === 1 && !(await language.count()));
  await settings.getByRole('button', { name: /^Language/ }).click();
  await language.getByRole('button', { name: 'Close' }).click();
  check('the X closes both', !(await settings.count()) && !(await language.count()));
  check('focus back on the Settings button after both', await backOnButton());

  // A question over a window: no X, only it closes, by Escape or a tap beside.
  const protection = page.getByRole('dialog', { name: 'Change protection' });
  const question = page.getByRole('alertdialog', { name: 'Switch to temporary?' });

  const ask = async () => {
    await page.getByText('Temporary', { exact: true }).click();
    await protection.getByRole('button', { name: 'Switch' }).click();
    await question.waitFor();
  };

  const protectionPage = page.getByRole('dialog', { name: 'Protection' });

  await openSettings(page);
  await settings.getByRole('button', { name: /^Protection/ }).click();
  await protectionPage.getByRole('button', { name: 'Change protection' }).click();
  await ask();
  check('the question: on top', await onTop(question));
  check('the question: no X', !(await question.getByRole('button', { name: 'Close' }).count()));
  await shot(page, `${type.name()}-question`);
  await page.keyboard.press('Escape');
  check('Escape closes only the question', !(await question.count()) && await protection.count() === 1);
  await ask();
  await page.mouse.click(5, 5);
  check('a tap beside closes only the question', !(await question.count()) && await protection.count() === 1);

  // Escape twice with no tap between: the browser closes the window below by force on the second; the app follows.
  await ask();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check(
    'Escape twice: the question, then back to Protection',
    !(await protection.count()) && await protectionPage.count() === 1,
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check('a third Escape: back to Settings', !(await protectionPage.count()) && await settings.count() === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check('a fourth Escape: Settings closed', !(await settings.count()));
  check('no window left open by the browser alone', await page.evaluate(() => !document.querySelector('dialog')));

  // The backup's progress over a window: on top, nothing closes it but the backup's end.
  const progress = page.getByRole('alertdialog', { name: 'Making a backup' });

  await openSettings(page);
  await backup(page, true);
  await progress.waitFor();
  check('progress: on top of Settings', await onTop(progress));
  check('progress: the window has the focus, not Cancel', (await focused(page)).tag === 'DIALOG');
  await shot(page, `${type.name()}-progress`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.mouse.click(5, 5);
  await page.waitForTimeout(200);
  check('progress: Escape and a tap beside leave it open', await progress.count() === 1 && await onTop(progress));
  await backup(page, false);
  check('progress: gone when the backup ends', !(await progress.count()));
  await page.keyboard.press('Escape');

  // A field with autoFocus inside a window takes the focus.
  await addContact(page, { id: 'anna', name: 'Anna' });

  const contacts = page.getByRole('dialog', { name: 'Contacts' });

  await page.getByRole('button', { name: 'Contacts', exact: true }).click();
  check('Contacts: the search has the focus', await contacts.getByLabel('Search').evaluate(
    input => input === document.activeElement,
  ));

  // Opened while a text field had the focus: with a keyboard, focus goes back to it.
  await contacts.getByRole('button', { name: 'Anna' }).click();

  const composer = page.locator('textarea');

  await composer.click();
  await page.evaluate(() => document.querySelector('[aria-label="Settings"]').click());
  await settings.waitFor();
  await page.evaluate(() => document.querySelector('dialog [aria-label="Close"]').click());
  check(
    'with a keyboard: focus back in the composer',
    await composer.evaluate(element => element === document.activeElement),
  );

  // A window over a full-screen element (a call in full screen).
  await page.evaluate(() => {
    const stage = document.createElement('div');

    stage.id = 'stage';
    stage.style.background = 'black';
    stage.innerHTML = '<button id="full">full</button>';
    stage.querySelector('button').onclick = () => stage.requestFullscreen();
    document.body.append(stage);
  });
  await page.click('#full');
  await page.waitForTimeout(500);

  if (await page.evaluate(() => document.fullscreenElement?.id === 'stage')) {
    await page.evaluate(() => document.querySelector('[aria-label="Settings"]').click());
    await settings.waitFor();
    check('over full screen: Settings on top', await onTop(settings));
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.exitFullscreen().catch(() => undefined));
  } else {
    note('full screen not available here: skipped');
  }

  await browser.close();
};

// On a phone, focus doesn't go back to a text field: it would pop up the keyboard.
const phone = async () => {
  section('chromium, phone');

  const browser = await chromium.launch();
  const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'en-GB' });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[page error] ${err.message}`));
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).waitFor();
  await addContact(page, { id: 'anna', name: 'Anna' });
  await page.getByRole('button', { name: 'Contacts', exact: true }).click();
  await page.getByRole('dialog', { name: 'Contacts' }).getByRole('button', { name: 'Anna' }).tap();

  const composer = page.locator('textarea');

  await composer.tap();
  // A phone's tap on a button leaves the focus where it was (Safari), so open it without moving the focus.
  await page.evaluate(() => document.querySelector('[aria-label="Settings"]').click());
  await page.getByRole('dialog', { name: 'Settings' }).waitFor();
  await page.evaluate(() => document.querySelector('dialog [aria-label="Close"]').click());
  check(
    'on a phone: focus not back in the composer',
    await composer.evaluate(element => element !== document.activeElement),
  );
  await browser.close();
};

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

await runParts({
  chromium: () => run(chromium),
  firefox: () => run(firefox),
  webkit: () => run(webkit),
  phone,
});
