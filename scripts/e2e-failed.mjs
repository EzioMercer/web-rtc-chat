// When something goes wrong, the app says so instead of leaving a blank page (Chromium, Firefox and WebKit):
// - start: the browser's storage blocked (refused, missing, broken), in English and in the device's language, what a
//   bug report holds, Reload once it is allowed again; a storage that never answers; the app's code not downloaded,
//   one the browser can't run, and no JavaScript (the page's own words, from index.html);
// - parts: messages, one message, the composer, the call's panel, the list, a window and the whole screen that can't be
//   drawn: only that part goes, the words being written and a call stay, Try again brings it back;
// - later: the windows that aren't in the first download (features/later): one opened before its file is here, a file
//   that can't be had, Try again once it can, and a call, which needs none of it;
// - every such screen checked by axe, and on a phone and in Arabic nothing wider than the screen.
//   npm run e2e -- failed [--shots=folder]
import axe from 'axe-core';
import { chromium, devices, firefox, webkit } from 'playwright';
import { addContact } from './lib/addContact.mjs';
import { APP_URL } from './lib/address.mjs';
import { createIdentity } from './lib/createIdentity.mjs';
import { runParts } from './lib/runParts.mjs';
import { shot } from './lib/shot.mjs';
import { soon } from './lib/soon.mjs';
import { report } from './report.mjs';

const WIDE = { width: 1100, height: 820 };

const { note, section } = report;

// Which browser it is, before what is checked.
let engine = '';

const check = (ok, what) => report.check(ok, `${engine}: ${what}`);

const shows = (locator, timeout = 10_000) => locator.waitFor({ timeout }).then(() => true, () => false);

const axeFinds = async (page, where) => {
  await page.evaluate(axe.source);

  const found = await page.evaluate(async () => (await window.axe.run(document, {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
  })).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 120)}`));

  check(found.length === 0, `${where}: axe finds nothing ${found.join(' | ')}`);
};

const noWider = async (page, where) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  check(over <= 0, `${where}: nothing wider than the screen (${over} px)`);
};

// Ways a browser refuses its storage: as Firefox does with cookies blocked, as Chrome does with a damaged profile, and
// with no IndexedDB at all.
const BLOCKED = {
  refused: () => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
  },
  broken: () => {
    IDBFactory.prototype.open = () => {
      const request = new EventTarget();

      setTimeout(() => {
        request.error = new DOMException('Internal error opening backing store for indexedDB.open.', 'UnknownError');
        request.onerror();
      });

      return request;
    };
  },
  missing: () => {
    Object.defineProperty(window, 'indexedDB', { value: undefined });
  },
};

// A page with `before` run in it first, and `options` for its context.
const openPage = async (browser, { before, arg, options, ready } = {}) => {
  const context = await browser.newContext({ viewport: WIDE, locale: 'en-GB', reducedMotion: 'reduce', ...options });
  const page = await context.newPage();

  page.setDefaultTimeout(15_000);

  if (before) {
    await page.addInitScript(before, arg);
  }

  await ready?.(context, page);
  await page.goto(APP_URL, { timeout: 60_000 });

  return { context, page };
};

// The app's own first file (the libraries beside it have names of their own).
const MAIN = '**/assets/app-*.js';

const startFailures = async (type, name) => {
  const browser = await type.launch();

  for (const [how, before] of Object.entries(BLOCKED)) {
    const { context, page } = await openPage(browser, { before });

    check(await shows(page.getByRole('heading', { name: 'P2P Chat couldn\'t start' })), `storage ${how}: said`);
    check(await page.getByRole('alert').textContent() === 'This browser doesn\'t let the app use its storage, '
    + 'where your keys and chats are kept.', `storage ${how}: why`);
    check(await page.getByRole('listitem').count() === 5, `storage ${how}: what to try`);

    if (how === 'refused') {
      await shot(page, `${name}-storage`);
      await axeFinds(page, 'storage blocked');
      await page.getByText('Details for a bug report').click();

      const text = await page.locator('pre').first().textContent();

      note(text);
      check(
        text.startsWith('StorageClosed: ') && text.includes('Caused by SecurityError: ') && text.includes('Version '),
        'the report says what and where',
      );
      await axeFinds(page, 'the report open');
      await shot(page, `${name}-report`);
    }

    await context.close();
  }

  // In the language of the device, which needs no storage.
  for (const [locale, title, options] of [
    ['de-DE', 'P2P Chat konnte nicht starten', {}],
    ['ar', null, devices['iPhone 14']],
  ]) {
    const { context, page } = await openPage(browser, {
      before: BLOCKED.refused,
      options: { locale, ...(options.viewport ? { viewport: options.viewport } : {}) },
    });

    check(
      await shows(title ? page.getByRole('heading', { name: title }) : page.locator('html[dir="rtl"] h1')),
      `storage blocked, said in the device's language (${locale})`,
    );
    await noWider(page, `storage blocked, ${locale}`);
    await shot(page, `${name}-storage-${locale}`);
    await context.close();
  }

  // Once the storage is allowed, Reload is enough.
  {
    const { context, page } = await openPage(browser, {
      before: () => {
        if (!sessionStorage.getItem('allowed')) {
          IDBFactory.prototype.open = () => {
            throw new DOMException('The operation is insecure.', 'SecurityError');
          };
        }
      },
    });

    await page.getByRole('heading', { name: 'P2P Chat couldn\'t start' }).waitFor();
    await page.evaluate(() => sessionStorage.setItem('allowed', '1'));
    await page.getByRole('button', { name: 'Reload' }).click();
    check(await shows(page.getByRole('button', { name: 'Create my identity' })), 'allowed again, Reload opens it');
    await context.close();
  }

  // A storage that never answers: after a while, said, and the app opens under it once it does.
  {
    const { context, page } = await openPage(browser, {
      before: () => {
        const open = IDBFactory.prototype.open;
        const later = window.setTimeout;

        IDBFactory.prototype.open = function (...args) {
          const request = new EventTarget();

          window.answer = () => {
            const real = open.apply(indexedDB, args);

            real.onupgradeneeded = () => {
              request.result = real.result;
              request.onupgradeneeded();
            };

            real.onsuccess = () => {
              request.result = real.result;
              request.onsuccess();
            };
          };

          return request;
        };

        // The 20 seconds before it is said, as 1.
        window.setTimeout = (run, ms, ...args) => later(run, ms === 20_000 ? 1000 : ms, ...args);
      },
    });

    check(await shows(page.getByRole('heading', { name: 'Still starting' })), 'a slow start is said');
    await axeFinds(page, 'a slow start');
    await shot(page, `${name}-slow`);
    await page.evaluate(() => window.answer());
    check(await shows(page.getByRole('button', { name: 'Create my identity' })), 'and the app opens once it can');
    await context.close();
  }

  // Before any of the app's code runs: the page's own words.
  for (const [what, answer] of [
    ['not downloaded', route => route.abort()],
    ['one this browser can\'t run', route => route.fulfill({ contentType: 'text/javascript', body: 'const = 1;' })],
    ['one that breaks at once', route => route.fulfill({
      contentType: 'text/javascript',
      body: 'throw new Error("no such thing here")',
    })],
  ]) {
    const { context, page } = await openPage(browser, { ready: context => context.route(MAIN, answer) });

    check(await shows(page.getByRole('heading', { name: 'P2P Chat couldn\'t open' })), `the code ${what}: said`);
    await page.getByText('Details for a bug report').click();

    const text = await page.locator('#failed pre').textContent();

    note(text);
    check(text.includes('app-'), `the code ${what}: which file (${text.split('\n')[0]})`);

    if (what === 'not downloaded') {
      await shot(page, `${name}-page`);
      await axeFinds(page, 'the page\'s own words');
    }

    await context.unroute(MAIN);
    await page.getByRole('button', { name: 'Reload' }).click();
    check(await shows(page.getByRole('button', { name: 'Create my identity' })), `the code ${what}: Reload opens it`);
    check((await page.locator('#failed').count()) === 0, `the code ${what}: nothing of it left`);
    await context.close();
  }

  {
    const { context, page } = await openPage(browser, { options: { javaScriptEnabled: false } });

    check((await page.locator('noscript').textContent()).includes('needs JavaScript'), 'no JavaScript: said');
    await context.close();
  }

  await browser.close();
};

const run = (page, source, arg) => page.evaluate(
  async ({ s, a }) => new Function('a', `return (async () => {
    const { store } = await import('/web-rtc-chat/src/store/store.ts');
    const chat = await import('/web-rtc-chat/src/store/chat/chatSlice.ts');
    const call = await import('/web-rtc-chat/src/store/call/callSlice.ts');
    const app = await import('/web-rtc-chat/src/store/app/appSlice.ts');
    const ui = await import('/web-rtc-chat/src/store/ui/uiSlice.ts');
    const does = action => store.dispatch(action);
    ${s}
  })();`)(a),
  { s: source, a: arg },
);

const SECRET = 'Dinner at eight with Zoe';

const partFailures = async (type, name) => {
  const browser = await type.launch();
  const { page } = await openPage(browser);
  const failed = page.getByText('This part of the app couldn\'t be shown. The rest still works.');
  const again = page.getByRole('button', { name: 'Try again' });
  const box = page.locator('form textarea');
  const list = page.getByRole('region', { name: 'Messages' });

  // Only the tests' build has these switches (see lib/breakable.mjs).
  const breakIt = component => page.evaluate(([component, words]) => {
    window.broken = { [component]: words };
  }, [component, SECRET]);

  const repair = () => page.evaluate(() => {
    window.broken = {};
  });

  const open = id => run(page, 'does(ui.conversationSelected(a));', id);

  page.on('pageerror', err => note(`[page error] ${err.message}`));
  await createIdentity(page);

  for (const [id, title] of [['anna', 'Anna'], ['bob', 'Bob']]) {
    await addContact(page, { id, name: title });
    await run(page, 'does(chat.peerTextReceived({ key: a.id, id: \'p.\' + a.id, text: \'Hello from \' + a.title }));', {
      id,
      title,
    });
  }

  // One message.
  await open('anna');
  await breakIt('MessageText');
  await run(page, 'does(chat.peerTextReceived({ key: \'anna\', id: \'p.odd\', text: a }));', SECRET);
  check(
    await shows(page.locator('[data-id="p.odd"]').getByText('This message couldn\'t be shown.')),
    'a message that can\'t be drawn says so',
  );
  await repair();
  check(await page.locator('[data-id="p.anna"]').getByText('Hello from Anna').isVisible(), 'the others show');
  await shot(page, `${name}-message`);

  // All of a chat's messages: the call, the header and the words being written stay.
  await box.fill('Half a sentence');
  await run(page, 'does(call.callStarted({ key: \'anna\', status: 1, video: false, echoGuard: false }));');
  await page.getByRole('region', { name: 'Call' }).getByRole('button', { name: 'End', exact: true }).waitFor();
  await open('bob');
  await breakIt('MessageList');
  await open('anna');
  check(await shows(failed), 'messages that can\'t be drawn: said in their place');
  check(await box.inputValue() === 'Half a sentence', 'the words being written stay');
  check(await page.getByRole('region', { name: 'Call' }).isVisible(), 'the call stays');
  check(
    await page.getByText('Reloading ends a call and clears words you haven\'t sent.').isVisible(),
    'what a reload would cost now',
  );
  await shot(page, `${name}-messages`);
  await axeFinds(page, 'messages that can\'t be drawn');
  await page.getByText('Details for a bug report').click();

  const text = await page.locator('details pre').textContent();

  note(text);
  check(
    /^TypeError: Broken: /.test(text) && !text.includes('Zoe') && !text.includes('Dinner'),
    'the report has nothing anyone wrote',
  );
  check(/ \S+\.js:\d+:\d+/.test(text), 'the report says where in the code');

  if (name === 'chromium') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.locator('details').getByRole('button', { name: 'Copy' }).click();
    check(await page.evaluate(() => navigator.clipboard.readText()) === text, 'Copy copies just that');
  }

  // Another chat with the same trouble gone, then back: each chat is tried anew.
  await repair();
  await again.click();
  check(await shows(list), 'Try again brings the messages back');

  // The composer: the words come back with it.
  await open('bob');
  await breakIt('Composer');
  await open('anna');
  check(await shows(failed) && await list.isVisible(), 'a composer that can\'t be drawn leaves the messages');
  await repair();
  await again.click();
  check(await shows(box) && await box.inputValue() === 'Half a sentence', 'and comes back with its words');

  // An answered call's panel: still heard, and it can be ended.
  await open('bob');
  await run(page, 'does(call.callActive());');
  await breakIt('CallPanel');
  await open('anna');
  await page.getByRole('button', { name: 'Hang up' }).waitFor();
  check(
    await failed.isVisible() && await page.locator('audio').count() === 1 && await list.isVisible(),
    'a call\'s panel that can\'t be drawn: the call goes on, still heard',
  );
  await shot(page, `${name}-call`);
  await page.getByRole('button', { name: 'Hang up' }).click();
  check(await run(page, 'return store.getState().call.status;') === 0, `and can be ended`);
  await repair();

  // The whole chat, with the way back; another chat is drawn again by itself.
  await breakIt('ChatHeader');
  await open('bob');
  check(
    await shows(failed) && await page.getByRole('button', { name: 'Settings' }).isVisible(),
    'a chat that can\'t be drawn leaves the list',
  );
  await axeFinds(page, 'a chat that can\'t be drawn');
  await repair();
  await open('anna');
  check(await shows(list), 'another chat opens');

  // The list of chats.
  await breakIt('ContactList');
  await run(page, 'does(chat.peerTextReceived({ key: \'bob\', id: \'p.new\', text: \'New\' }));');
  check(await shows(failed) && await list.isVisible(), 'a list that can\'t be drawn leaves the open chat');
  await shot(page, `${name}-list`);
  await repair();
  await again.click();
  check(await shows(page.getByRole('button', { name: 'Settings' })), 'and comes back');

  // A window.
  await breakIt('ContactsDialog');
  await page.getByRole('button', { name: 'Contacts' }).click();

  const windowFailed = page.getByRole('dialog', { name: 'Something went wrong' });

  check(await shows(windowFailed), 'a window that can\'t be drawn: one that says so');
  await shot(page, `${name}-window`);
  await axeFinds(page, 'a window that can\'t be drawn');
  await repair();
  await windowFailed.getByRole('button', { name: 'Try again' }).click();
  check(await shows(page.getByRole('dialog', { name: 'Contacts' })), 'Try again opens it');
  await page.getByRole('button', { name: 'Close' }).click();
  await breakIt('ContactsDialog');
  await page.getByRole('button', { name: 'Contacts' }).click();
  await windowFailed.getByRole('button', { name: 'Close' }).click();
  check(await windowFailed.count() === 0 && await list.isVisible(), 'closing it leaves the app as it was');
  await repair();

  // Everything on the screen: the state behind it stays.
  await breakIt('Messenger');
  await open('bob');

  const whole = page.getByRole('heading', { name: 'Something went wrong' });

  check(await shows(whole), 'a screen that can\'t be drawn at all says so');
  await shot(page, `${name}-screen`);
  await axeFinds(page, 'a screen that can\'t be drawn at all');
  await repair();
  await again.click();
  await open('anna');
  check(await shows(box) && await box.inputValue() === 'Half a sentence', 'Try again keeps the words being written');

  await browser.close();
};

// The files with the windows that a start doesn't need.
const WINDOWS = '**/assets/windows-*.js';
const WINDOWS_STYLE = '**/assets/windows-*.css';

const laterWindows = async (type, name) => {
  const browser = await type.launch();
  // Its download, held until told what becomes of it.
  let answer = null;

  let styleTries = 0;

  const { page } = await openPage(browser, {
    // In WebKit the worker's requests can't be held.
    options: { serviceWorkers: 'block' },
    ready: async (context) => {
      await context.route(WINDOWS, route => new Promise((resolve) => {
        answer = (how) => {
          answer = null;
          resolve(route[how]());
        };
      }));
      // Not to be had the first time.
      await context.route(WINDOWS_STYLE, (route) => {
        styleTries += 1;

        return styleTries > 1 ? route.continue() : route.abort();
      });
    },
  });

  const settings = page.getByRole('button', { name: 'Settings' });
  const coming = page.getByRole('dialog', { name: 'Loading…' });
  const windowFailed = page.getByRole('dialog', { name: 'Something went wrong' });

  await createIdentity(page, { windows: false });
  check(await soon(() => answer, 10_000), 'the windows\' file is asked for by itself');

  // Ringing, while it isn't here.
  await addContact(page, { id: 'anna', name: 'Anna' });
  await run(page, `does(ui.conversationSelected('anna'));
    does(call.callStarted({ key: 'anna', status: 2, video: false, echoGuard: false }));`);
  check(await shows(page.getByRole('button', { name: 'Accept' }).first()), 'a call rings without it');
  await run(page, 'does(call.callEnded());');

  await settings.click();
  check(await shows(coming), 'a window opened before it is here says that it is loading');
  await axeFinds(page, 'a window still loading');
  await shot(page, `${name}-loading`);
  await page.keyboard.press('Escape');
  check(await soon(async () => await coming.count() === 0, 5000), 'and can be closed');
  await settings.click();
  await coming.waitFor();

  // Refused each time it is tried.
  const refusing = setInterval(() => answer?.('abort'), 100);

  check(await shows(windowFailed), 'a file that can\'t be had: the window says so');
  check(await windowFailed.getByText(/^A part of the app couldn't be downloaded/).isVisible(), 'and why');
  await axeFinds(page, 'a window without its file');
  await shot(page, `${name}-missing`);
  clearInterval(refusing);
  await windowFailed.getByRole('button', { name: 'Try again' }).click();
  check(await soon(() => answer, 10_000), 'Try again asks for it anew');
  answer('continue');
  check(await shows(page.getByRole('dialog', { name: 'Settings' })), 'and opens the window once it comes');
  check(
    await page.evaluate(() => [...document.styleSheets].some(sheet => sheet.href?.includes('/assets/windows-'))),
    'with its style, which failed the first time',
  );
  await page.keyboard.press('Escape');
  check(
    await soon(() => settings.evaluate(button => button === document.activeElement), 5000),
    'closed, the focus is back',
  );

  await browser.close();
};

const part = (test, type) => () => {
  engine = type.name();
  section(engine);

  return test(type, engine);
};

await runParts({
  'start chromium': part(startFailures, chromium),
  'start firefox': part(startFailures, firefox),
  'start webkit': part(startFailures, webkit),
  'parts chromium': part(partFailures, chromium),
  'parts firefox': part(partFailures, firefox),
  'parts webkit': part(partFailures, webkit),
  'later chromium': part(laterWindows, chromium),
  'later firefox': part(laterWindows, firefox),
  'later webkit': part(laterWindows, webkit),
});
