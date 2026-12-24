// A call goes on while its chat isn't open: two browsers connect by hand-copied codes and call each other, then one of
// them goes to another chat and to the list. Their voice never stops (the same <audio>, playing on), the bar says that
// there is a call and what of us they see, mutes and hangs up, and their video stays in a small window: dragged by
// mouse and keyboard, never over the bars at the top and the bottom, a tap on it back to the call, closed with only the
// bar left, and then their video stops being sent after 10 seconds until the call is opened again. Parts `wide` (the
// list beside the chat) and `phone`, in Chromium and WebKit.
//   npm run e2e -- elsewhere
import { chromium, webkit } from 'playwright';
import { answerEcho } from './lib/answerEcho.mjs';
import { arriving } from './lib/arriving.mjs';
import { connect } from './lib/connect.mjs';
import { dispatch } from './lib/dispatch.mjs';
import { madeUpMedia } from './lib/madeUpMedia.mjs';
import { newUser } from './lib/newUser.mjs';
import { pause } from './lib/pause.mjs';
import { run } from './lib/run.mjs';
import { runParts } from './lib/runParts.mjs';
import { shot } from './lib/shot.mjs';
import { videoPlays } from './lib/videoPlays.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { report } from './report.mjs';

const { check, section } = report;

const WIDE = { width: 1200, height: 800 };
const PHONE = { width: 390, height: 760 };

// Opens a chat ('notes', 'manual'), or the list with null.
const select = (page, key) => dispatch(page, 'store/thunks/chat/selectConversation.ts', 'selectConversation', key);

const bar = page => page.getByRole('region', { name: 'Call', exact: true });

const small = page => page.getByRole('region', { name: 'Small video' });

// Follows the call's sound from now on: `window.sound()` says whether it is still the same element, playing, and the
// longest it stood still (ms).
const follow = page => page.evaluate(() => {
  const audio = document.querySelector('audio');
  let at = audio.currentTime;
  let moved = performance.now();
  let longest = 0;

  setInterval(() => {
    if (audio.currentTime !== at) {
      at = audio.currentTime;
      moved = performance.now();
    }

    longest = Math.max(longest, performance.now() - moved);
  }, 20);

  window.sound = () => ({
    same: document.querySelector('audio') === audio && document.querySelectorAll('audio').length === 1,
    playing: !audio.paused && !audio.muted && audio.volume === 1 && audio.srcObject?.getAudioTracks().length === 1,
    longest: Math.round(longest),
  });
});

const heard = async (page, when) => {
  const { same, playing, longest } = await page.evaluate(() => window.sound());

  check(same && playing && longest < 500, `${when}: they are still heard, without a gap (${longest} ms at most)`);
  check((await arriving(page)).audio > 500, `${when}: their sound comes`);
};

const inside = (box, { top, bottom }, { width }) => (
  box.x >= 0 && box.x + box.width <= width && box.y >= top && box.y + box.height <= bottom
);

// The place for the small video: between the chat's or the list's bar at the top and what is at the bottom.
const place = (page, size) => page.evaluate(({ height }) => {
  const tap = 61;
  const call = document.querySelector('section[aria-label="Call"]').getBoundingClientRect();

  return { top: call.bottom + tap - 1, bottom: height - tap + 1 };
}, size);

const smallVideo = async (page, size, name) => {
  const box = () => small(page).boundingBox();

  const area = await place(page, size);
  const start = await box();

  check(inside(start, area, size), 'the small video is between the bars');
  check(start.x > size.width / 2 - start.width / 2, 'at first on the chat\'s side');
  check(start.width >= 90 && start.width <= size.width * 0.41, `and small (${Math.round(start.width)} px wide)`);
  await shot(page, `${name}-elsewhere`);

  const [x, y] = [start.x + 20, start.y + start.height - 15];

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 60, y + 40, { steps: 4 });
  await page.mouse.move(x - 120, y + 90, { steps: 4 });
  await page.mouse.up();
  await pause(300);

  const dragged = await box();

  check(Math.abs(start.x - 120 - dragged.x) < 3 && Math.abs(start.y + 90 - dragged.y) < 3, 'it follows a drag');
  check(await small(page).isVisible(), 'which doesn\'t open the call');

  await page.mouse.move(dragged.x + 20, dragged.y + dragged.height - 15);
  await page.mouse.down();
  await page.mouse.move(-500, 5000, { steps: 4 });
  await page.mouse.up();
  await pause(300);
  check(inside(await box(), area, size), 'dragged out of the app, it stops at the edge');

  await small(page).getByRole('button', { name: 'Back to the call' }).focus();

  const before = await box();

  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');

  const moved = await box();

  check(moved.x > before.x && moved.y < before.y, 'the arrow keys move it');
};

const elsewhere = (type, size) => async () => {
  const name = `${type.name()} ${size === PHONE ? 'phone' : 'wide'}`;
  const people = [];

  section(name);

  try {
    people.push(await newUser(chromium, 'A', { media: true, viewport: PHONE }));
    people.push(await newUser(type, 'B', {
      media: type === chromium,
      viewport: size,
      ready: context => context.addInitScript(madeUpMedia, type === webkit),
    }));

    const [a, b] = people.map(person => person.page);

    await answerEcho(a);
    await answerEcho(b);
    await connect(a, b);
    await a.getByRole('button', { name: 'Video call' }).click();
    await b.getByRole('button', { name: 'Accept', exact: true }).click();
    check(await waitFor('their video', 15, () => videoPlays(b)), 'in the call\'s chat their video plays');
    check(await small(b).count() === 0, 'and there is no small one');
    await follow(b);

    // Another chat.
    await select(b, 'notes');
    check(await waitFor('small video', 5, () => videoPlays(b)), 'in another chat it goes on, small');
    await heard(b, 'in another chat');
    check(await bar(b).getByText('In a call with the manual connection').isVisible(), 'the bar says there is a call');
    check(await bar(b).getByText('Your camera is on').isVisible(), 'and that our camera is on');
    check(await videoPlays(a), 'they still see us');
    await smallVideo(b, size, name);

    // The list, then back with a tap on the video.
    await select(b, null);
    check(await waitFor('small video', 5, () => videoPlays(b)), 'over the list it goes on');
    await shot(b, `${name}-list`);

    const at = await small(b).boundingBox();

    await b.mouse.click(at.x + 20, at.y + at.height - 15);
    await b.getByRole('button', { name: 'End', exact: true }).waitFor();
    check(await waitFor('big video', 5, () => videoPlays(b)), 'a tap on it opens the call');
    check(await small(b).count() === 0 && await bar(b).count() === 1, 'which shows it big, with no bar');

    // Closed: only the bar.
    await select(b, 'notes');
    await small(b).getByRole('button', { name: 'Close the small video' }).click();
    check(await small(b).count() === 0 && await bar(b).isVisible(), 'closed, only the bar is left');
    await pause(6000);
    check((await arriving(b)).video > 2000, 'their video still comes for a while');
    check(
      await waitFor('no video', 8, async () => (await arriving(b)).video < 500),
      'after 10 seconds it isn\'t sent any more',
    );
    await heard(b, 'without the video');
    await bar(b).getByRole('button', { name: /In a call/ }).click();
    check(await waitFor('their video', 5, async () => (await arriving(b)).video > 2000), 'in the call again it comes');
    check(await waitFor('big video', 5, () => videoPlays(b)), 'and plays');
    await select(b, 'notes');
    check(await waitFor('small video', 5, () => videoPlays(b)), 'and leaving it shows the small one again');

    // The bar's buttons.
    await bar(b).getByRole('button', { name: 'Mute' }).click();
    await a.getByText('Peer is muted').waitFor();
    check(await bar(b).getByRole('button', { name: 'Unmute' }).isVisible(), 'muted from the bar: they are told');
    await bar(b).getByRole('button', { name: 'Unmute' }).click();
    await a.getByText('Peer is muted').waitFor({ state: 'detached' });

    // Their camera goes off, ours too.
    await a.getByRole('button', { name: 'Turn camera off' }).click();
    check(
      await waitFor('no small video', 5, async () => await small(b).count() === 0),
      'their camera off: only the bar',
    );
    await a.getByRole('button', { name: 'Turn camera on' }).click();
    check(await waitFor('small video', 10, () => videoPlays(b)), 'and on again: the small video is back');
    await heard(b, 'all the while');
    await run(b, `
      const { toggleCam } = await import('/web-rtc-chat/src/store/thunks/call/toggleCam.ts');

      store.dispatch(toggleCam());
    `);
    check(await bar(b).getByText('Your camera is on').count() === 0, 'our camera off: the bar doesn\'t say it is on');

    await bar(b).getByRole('button', { name: 'Hang up' }).click();
    await a.getByRole('button', { name: 'End', exact: true }).waitFor({ state: 'detached' });
    check(
      await bar(b).count() === 0 && await small(b).count() === 0 && await b.locator('audio').count() === 0,
      'hung up from the bar: nothing of the call is left',
    );

    // One that rings.
    await a.getByRole('button', { name: 'Audio call' }).click();
    await bar(b).getByText('Incoming call from the manual connection').waitFor();
    check(await bar(b).getByRole('button').count() === 1, 'a call coming in: the bar only opens it');
    await bar(b).getByRole('button').click();
    await b.getByRole('button', { name: 'Accept', exact: true }).click();
    await a.getByRole('button', { name: 'End', exact: true }).waitFor();
    await select(b, 'notes');
    check(await bar(b).isVisible() && await small(b).count() === 0, 'an audio call: only the bar');
    check(await waitFor('their sound', 10, async () => (await arriving(b)).audio > 500), 'and their sound');
  } finally {
    await Promise.all(people.map(person => person.browser.close()));
  }
};

await runParts({
  'wide chromium': elsewhere(chromium, WIDE),
  'phone chromium': elsewhere(chromium, PHONE),
  'wide webkit': elsewhere(webkit, WIDE),
  'phone webkit': elsewhere(webkit, PHONE),
});
