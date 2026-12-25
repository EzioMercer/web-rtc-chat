// A call in a window over all other programs (picture-in-picture): two browsers connect by hand-copied codes and call
// each other. `window`: where a window of our own can float (Chrome, Edge, Firefox on a computer), it has their video,
// styled, and mute, camera and hang up that work; it follows the app's colour, stays while chats change, counts as
// looking while the app is out of sight, and goes with the call. `video`: where only a <video> can (Safari, Android),
// that floats, also from chat to chat. `none`: where neither can, there is no button. `refused`: it can't be had, and
// the chat says so. Chromium is all of them: what it has more than the others is taken away.
//   npm run e2e -- floating
import { chromium } from 'playwright';
import { answerEcho } from './lib/answerEcho.mjs';
import { arriving } from './lib/arriving.mjs';
import { connect } from './lib/connect.mjs';
import { dispatch } from './lib/dispatch.mjs';
import { newUser } from './lib/newUser.mjs';
import { pause } from './lib/pause.mjs';
import { runParts } from './lib/runParts.mjs';
import { shot } from './lib/shot.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { report } from './report.mjs';

const { check } = report;

// Opens a chat ('notes', 'manual'), or the list with null.
const select = (page, key) => dispatch(page, 'store/thunks/chat/selectConversation.ts', 'selectConversation', key);

const end = page => page.getByRole('button', { name: 'End', exact: true });

// The same button in the call's own chat and on the bar.
const OPEN = 'Open a floating window';
const CLOSE = 'Close the floating window';

const button = (page, name) => page.getByRole('button', { name, exact: true });

const small = page => page.getByRole('region', { name: 'Small video' });

// A video call between two, the second in a browser prepared with `ready`; then `part` with both pages.
const inCall = (ready, part) => async () => {
  const people = [];

  try {
    people.push(await newUser(chromium, 'A', { media: true, viewport: { width: 420, height: 800 } }));
    people.push(await newUser(chromium, 'B', {
      media: true,
      viewport: { width: 1200, height: 800 },
      ready: context => context.addInitScript(ready),
    }));

    const [a, b] = people.map(person => person.page);

    await answerEcho(a);
    await answerEcho(b);
    await connect(a, b);
    await a.getByRole('button', { name: 'Video call' }).click();
    await b.getByRole('button', { name: 'Accept', exact: true }).click();
    await end(a).waitFor();
    await waitFor('their video', 15, async () => (await arriving(b)).video > 2000);
    await part(a, b);
  } finally {
    await Promise.all(people.map(person => person.browser.close()));
  }
};

// Out of sight, as the browser would tell the page.
const hide = (page, hidden) => page.evaluate((value) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (value ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);

// What the page offers the browser to open by itself, kept so that the test can ask as the browser would.
const keepOffers = () => {
  const { mediaSession } = navigator;
  const set = mediaSession.setActionHandler.bind(mediaSession);

  window.offers = {};
  mediaSession.setActionHandler = (action, handler) => {
    window.offers[action] = handler;
    set(action, handler);
  };
};

const offered = page => page.evaluate(() => Boolean(window.offers.enterpictureinpicture));

const inWindow = async (a, b) => {
  const [win] = await Promise.all([b.context().waitForEvent('page'), button(b, OPEN).click()]);
  const video = win.locator('video');

  await video.waitFor();

  const plays = () => video.evaluate(async (element) => {
    const before = element.currentTime;

    await new Promise(resolve => setTimeout(resolve, 500));

    return element.videoWidth > 0 && element.muted && element.currentTime > before;
  });

  check(await waitFor('their video', 5, plays), 'their video plays in the window');
  check(await win.getByRole('button').count() === 3, 'with three buttons under it');
  await win.setViewportSize({ width: 340, height: 256 });

  const looks = await win.evaluate(() => {
    const { width, height } = document.querySelector('video').getBoundingClientRect();
    const last = [...document.querySelectorAll('button')].at(-1).getBoundingClientRect();

    return {
      video: width === window.innerWidth && height > window.innerHeight / 2,
      buttons: last.width === 44 && last.bottom <= window.innerHeight,
      scrolls: document.documentElement.scrollHeight > window.innerHeight,
      lang: document.documentElement.lang,
    };
  });

  check(looks.video && looks.buttons && !looks.scrolls, `it is styled and fits (${JSON.stringify(looks)})`);
  check(looks.lang === 'en', 'and has the app\'s language');
  await shot(win, 'window');
  await shot(b, 'app');

  await win.getByRole('button', { name: 'Mute' }).click();
  await a.getByText('Peer is muted').waitFor();
  await win.getByRole('button', { name: 'Unmute' }).click();
  await a.getByText('Peer is muted').waitFor({ state: 'detached' });
  await win.getByRole('button', { name: 'Turn camera off' }).click();
  await win.getByRole('button', { name: 'Turn camera on' }).click();
  check(await waitFor('our video', 5, async () => (await arriving(a)).video > 2000), 'mute and the camera work there');

  await select(b, 'notes');
  await pause(300);
  check(!win.isClosed() && await plays(), 'another chat opened in the app: the window stays');
  check(await small(b).count() === 0, 'and there is no small video as well');
  await hide(b, true);
  await pause(12_000);
  check((await arriving(b)).video > 2000, 'the app out of sight for long: their video still comes');
  await hide(b, false);

  await a.getByRole('button', { name: 'Turn camera off' }).click();
  check(await waitFor('no video', 5, async () => await video.count() === 0), 'their camera off: no video there');
  check(!await offered(b), 'and nothing for the browser to open by itself');
  await shot(win, 'window-no-video');
  await a.getByRole('button', { name: 'Turn camera on' }).click();
  await video.waitFor();
  check(await waitFor('their video', 5, plays), 'and on again: it is back');

  // The app's colour chosen meanwhile, and the app's own again.
  const chosen = color => dispatch(b, 'store/thunks/theme/chooseColor.ts', 'chooseColor', color);

  const blue = () => win.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--blue-70'));

  const own = await blue();

  await chosen('#d81b60');

  const pink = await blue();

  await chosen('#3f60de');
  check(own === '#3f60de' && pink !== own && await blue() === own, `the app's colour is followed (${own}, ${pink})`);

  // Closed with the bar's button, as with the browser's own.
  await button(b, CLOSE).click();
  check(await waitFor('closed', 5, () => win.isClosed()), 'the bar\'s button closes it');
  await small(b).waitFor();

  const [second] = await Promise.all([
    b.context().waitForEvent('page'),
    button(b, OPEN).click(),
  ]);

  await second.locator('video').waitFor();
  check(await small(b).count() === 0, 'and opens it again');
  // Closed by the browser, not by us.
  await second.evaluate(() => window.close());
  await small(b).waitFor();
  check(await button(b, OPEN).isVisible(), 'closed by the browser: the app knows');

  const [third] = await Promise.all([
    b.context().waitForEvent('page'),
    b.evaluate(() => window.offers.enterpictureinpicture()),
  ]);

  await third.locator('video').waitFor();
  check(await small(b).count() === 0, 'the browser may open it by itself');
  // The window goes as it is clicked, sometimes before the click is done.
  await third.getByRole('button', { name: 'Hang up' }).click().catch(() => undefined);
  await end(a).waitFor({ state: 'detached' });
  check(await waitFor('closed', 5, () => third.isClosed()), 'hung up there: the call ends, and the window with it');
  check(!await offered(b), 'and it isn\'t offered any more');
};

const floats = page => page.evaluate(() => {
  const video = document.pictureInPictureElement;

  return Boolean(video && !video.paused && video.videoWidth > 0 && video.srcObject?.active);
});

// Whether the buttons are on the screen, whole, whatever the phone's width.
const fit = (page, names) => page.evaluate(all => all.every((name) => {
  const box = document.querySelector(`button[aria-label="${name}"]`)?.getBoundingClientRect();

  return box && box.width >= 44 && box.left >= 0 && box.right <= window.innerWidth;
}), names);

const asVideo = async (a, b) => {
  // A small phone.
  await b.setViewportSize({ width: 320, height: 640 });
  check(await fit(b, ['Mute', OPEN, 'End']), 'the call\'s buttons fit on a small phone');
  await shot(b, 'phone-call');
  await button(b, OPEN).click();
  check(await waitFor('floating', 5, () => floats(b)), 'their video floats by itself');
  await select(b, 'notes');
  await pause(300);
  check(await floats(b) && await small(b).count() === 0, 'and goes on from chat to chat');
  await hide(b, true);
  await pause(12_000);
  check((await arriving(b)).video > 2000, 'the app out of sight for long: their video still comes');
  await hide(b, false);
  await button(b, CLOSE).click();
  await small(b).waitFor();
  check(!await floats(b), 'the bar\'s button closes it');
  check(await fit(b, ['Mute', OPEN, 'Hang up']), 'the bar\'s buttons fit on a small phone');
  await shot(b, 'phone-bar');
  await button(b, OPEN).click();
  await waitFor('floating', 5, () => floats(b));
  await end(a).click();
  check(await waitFor('gone', 5, async () => !await floats(b)), 'the call ended: it is gone');
};

const without = async (a, b) => {
  check(await button(b, OPEN).count() === 0, 'no button in the call');
  await select(b, 'notes');
  await small(b).waitFor();
  check(await button(b, OPEN).count() === 0, 'nor on the bar');
};

const refused = async (a, b) => {
  await button(b, OPEN).click();
  check(
    await waitFor('said', 5, () => b.getByText('Could not open a floating window.').first().isVisible()),
    'the chat says that it couldn\'t be opened',
  );
  check(await end(b).isVisible(), 'and the call goes on');
};

await runParts({
  window: inCall(keepOffers, inWindow),
  video: inCall(() => delete window.documentPictureInPicture, asVideo),
  none: inCall(() => {
    delete window.documentPictureInPicture;
    Object.defineProperty(document, 'pictureInPictureEnabled', { value: false });
  }, without),
  refused: inCall(() => {
    window.documentPictureInPicture.requestWindow = () => Promise.reject(new Error('no'));
  }, refused),
});
