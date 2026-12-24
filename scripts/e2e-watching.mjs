// Video nobody looks at (Settings → Calls → Pause their video when I'm not looking): two browsers connect by
// hand-copied codes and call each other. Out of sight for 10 seconds, the video stops coming and the sound goes on,
// with nothing to see on the other side and no new offer; back in sight it is there again at once (the time is
// measured). Also what changes meanwhile (another camera, the camera off and on, a screen, a move to another
// connection), both sides away, a floating window, an audio call, a call that ends or starts then, the relay's limit,
// and the setting off. A test can't hide a page for real, so the page is told that it is hidden. Chromium with
// Chromium and with WebKit (Firefox can't connect in the cloud container).
//   npm run e2e -- watching
import { chromium, webkit } from 'playwright';
import { APP_URL } from './lib/address.mjs';
import { runParts } from './lib/runParts.mjs';
import { report } from './report.mjs';

const { check, note, problem, section } = report;

// The app's own wait before it counts as away (AWAY_MS), and some room.
const AWAY = 10_000;
const ROOM = 2500;

// The second of Chromium's made-up cameras can't be sent, so the test goes on to the third.
const CHROMIUM = [
  '--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream=device-count=3',
  '--autoplay-policy=no-user-gesture-required',
  // It hides its addresses behind names WebKit can't look up.
  '--disable-features=WebRtcHideLocalIpsWithMdns',
];

// Runs in the page before the app: `lookAway` and `lookBack` hide and show it, and a made-up camera, microphone and
// screen where the browser has none for tests.
const prepare = (fakeMedia) => {
  let hidden = false;

  Object.defineProperty(document, 'hidden', { get: () => hidden });
  Object.defineProperty(document, 'visibilityState', { get: () => (hidden ? 'hidden' : 'visible') });

  const show = value => () => {
    hidden = value;
    document.dispatchEvent(new Event('visibilitychange'));
  };

  window.lookAway = show(true);
  window.lookBack = show(false);

  // A picture that changes all the time, in one colour (`hue`), and a tone.
  const picture = (hue) => {
    const canvas = document.createElement('canvas');
    const brush = canvas.getContext('2d');
    let count = 0;

    canvas.width = 640;
    canvas.height = 480;
    setInterval(() => {
      count += 1;
      brush.fillStyle = `hsl(${hue} 90% ${40 + (count % 20)}%)`;
      brush.fillRect(0, 0, 640, 480);
      brush.fillStyle = 'white';
      brush.fillRect((count * 9) % 600, 200, 40, 40);
    }, 40);

    return canvas.captureStream(25).getVideoTracks()[0];
  };

  const tone = () => {
    const audio = new AudioContext();
    const source = audio.createOscillator();
    const out = audio.createMediaStreamDestination();
    const volume = audio.createGain();

    volume.gain.value = 0.05;
    source.connect(volume).connect(out);
    source.start();
    void audio.resume();

    return out.stream.getAudioTracks()[0];
  };

  // On the prototype: WebKit forgets what is set on navigator.mediaDevices itself.
  if (fakeMedia) {
    MediaDevices.prototype.getUserMedia = ({ audio, video }) => Promise.resolve(new MediaStream([
      ...(audio ? [tone()] : []),
      ...(video ? [picture(200)] : []),
    ]));
  }

  // Asking for a real screen needs a click and a window to choose from.
  MediaDevices.prototype.getDisplayMedia = () => Promise.resolve(new MediaStream([picture(20)]));
};

const user = async (type, name) => {
  const browser = await type.launch(type === chromium ? { args: CHROMIUM } : {});
  const context = await browser.newContext({
    ...(type === chromium ? { permissions: ['microphone', 'camera'] } : {}),
    viewport: { width: 420, height: 800 },
  });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.addInitScript(prepare, type === webkit);
  // The made-up microphones can sound like an echo: its question would cover the buttons.
  await page.addLocatorHandler(
    page.getByRole('alertdialog', { name: 'They hear an echo' }),
    dialog => dialog.getByRole('button', { name: 'No', exact: true }).click(),
  );
  await page.goto(APP_URL);
  await page.getByText('No protection', { exact: true }).click();
  await page.getByRole('button', { name: 'Create my identity' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Connect manually' }).click();

  return { browser, page };
};

const connect = async (a, b) => {
  const code = page => page.waitForFunction(() => document.querySelectorAll('textarea')[1]?.value.length > 10)
    .then(() => page.locator('textarea').nth(1).inputValue());

  await a.getByRole('button', { name: 'Host' }).click();
  await b.locator('textarea').first().fill(await code(a));
  await b.getByRole('button', { name: 'Join' }).click();
  await a.locator('textarea').first().fill(await code(b));
  await a.getByRole('button', { name: 'Connect' }).click();
  await a.getByText('Connected. Say hi!').waitFor({ timeout: 30000 });
};

// Runs `fn` in the page with the manual session and the app's modules at hand.
const inApp = (page, fn, arg) => page.evaluate(async ([source, value]) => {
  const { sessions, media } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { startMove } = await import('/web-rtc-chat/src/store/thunks/move/startMove.ts');
  const { tuneSenders } = await import('/web-rtc-chat/src/core/webrtc/tuneSenders.ts');
  const { SessionRoute } = await import('/web-rtc-chat/src/core/webrtc/SessionRoute.ts');
  const { MovePhase } = await import('/web-rtc-chat/src/core/webrtc/types.ts');
  const session = sessions.get('manual');
  const ctx = { session, media, store, startMove, tuneSenders, SessionRoute, MovePhase, value };

  return new Function('ctx', `return (${source})(ctx)`)(ctx);
}, [fn.toString(), arg]);

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const waitFor = async (what, seconds, test) => {
  for (let i = 0; i < seconds * 5; i += 1) {
    if (await test()) {
      return true;
    }

    await pause(200);
  }

  problem(`timed out: ${what}`);

  return false;
};

// What of theirs came in the next second, in bytes, on the connection the call uses.
const arriving = page => inApp(page, async ({ session }) => {
  const { peer } = session;

  const count = async () => {
    const total = { audio: 0, video: 0 };

    (await peer.getStats()).forEach((stat) => {
      if (stat.type === 'inbound-rtp') {
        total[stat.kind] += stat.bytesReceived ?? 0;
      }
    });

    return total;
  };

  const before = await count();

  await new Promise(resolve => setTimeout(resolve, 1000));

  const after = await count();

  return { audio: after.audio - before.audio, video: after.video - before.video };
});

// Their video comes: more than the odd packet that keeps the connection known.
const comes = async page => (await arriving(page)).video > 2000;

const stopped = async page => (await arriving(page)).video < 500;

const away = page => page.evaluate(() => window.lookAway());

// Shows the page again. Returns how long their next picture took (ms), or null if none came.
const back = page => page.evaluate(() => new Promise((resolve) => {
  const video = [...document.querySelectorAll('video')].find(v => !v.muted && v.srcObject?.getVideoTracks().length);
  const canvas = document.createElement('canvas');
  const brush = canvas.getContext('2d', { willReadFrequently: true });

  [canvas.width, canvas.height] = [160, 120];

  const picture = () => {
    brush.drawImage(video, 0, 0, 160, 120);

    return brush.getImageData(0, 0, 160, 120).data.join();
  };

  // The last one, which stayed when they stopped sending: only another counts (WebKit reports this one again).
  const frozen = picture();
  const start = performance.now();

  const look = () => {
    const took = performance.now() - start;

    if (picture() !== frozen) {
      resolve(Math.round(took));
    } else if (took > 8000) {
      resolve(null);
    } else {
      setTimeout(look, 5);
    }
  };

  window.lookBack();
  look();
}));

// The offers and answers made so far, and what the connection log says.
const log = page => inApp(page, ({ store }) => (
  (store.getState().sessions.log.manual ?? []).map(line => line.text ?? line).join('\n')
));

// The same without the echo, which the made-up microphones can sound like at any time.
const quietLog = async page => (await log(page)).split('\n').filter(line => !/echo/i.test(line)).join('\n');

const setups = async page => (await log(page)).split('\n').filter(line => line.includes('Call setup')).length;

const call = async (a, b, name) => {
  await a.getByRole('button', { name }).click();
  await b.getByRole('button', { name: 'Accept', exact: true }).click();
  await a.getByRole('button', { name: 'End', exact: true }).waitFor();
};

const hangUp = async (a, b) => {
  await a.getByRole('button', { name: 'End', exact: true }).click();
  await b.getByRole('button', { name: 'End', exact: true }).waitFor({ state: 'detached' });
  await pause(500);
};

const times = [];

// `page` looks again: their video is there at once.
const looksBack = async (page, what) => {
  const took = await back(page);

  times.push(took ?? Infinity);
  check(took !== null && took < 1000, `${what}: their picture is back in under a second (${took} ms)`);
  check(await waitFor('their video', 5, () => comes(page)), `${what}: and goes on`);
};

const basics = async (a, b) => {
  const before = await setups(a);
  const logged = await quietLog(a);

  // The line with the call's traffic is there from the first seconds on.
  await a.getByText('Call traffic').waitFor({ state: 'attached' });

  const shown = await a.locator('[role=main]').innerText();

  await away(b);
  await pause(AWAY - 3000);
  check(await comes(b), 'out of sight for a few seconds: their video still comes');
  check(await waitFor('no video', 6, () => stopped(b)), 'out of sight for 10 seconds: it stops');

  const rest = await arriving(b);

  check(rest.audio > 500, `their sound goes on (${rest.audio} bytes a second; video ${rest.video})`);
  check(await comes(a), 'the one who left is still seen');
  check(await inApp(a, ({ media, store }) => (
    media.localStream.getVideoTracks()[0].readyState === 'live' && store.getState().call.cam
  )), 'the other side\'s camera stays on');

  const same = text => text.replace(/\d+:\d+|\d+(\.\d+)?/g, '#');

  const shownNow = await a.locator('[role=main]').innerText();

  check(same(shownNow) === same(shown), 'nothing changes on the other side');

  if (same(shownNow) !== same(shown)) {
    problem(`before:\n${shown}\nnow:\n${shownNow}`);
  }

  check(await quietLog(a) === logged, 'their connection log doesn\'t tell either');
  await looksBack(b, 'looking again');
  check(await setups(a) === before, 'no new offer was needed');

  await away(b);
  await pause(4000);
  await b.evaluate(() => window.lookBack());
  await pause(AWAY - 3000);
  check(await comes(b), 'a short look away changes nothing');
};

const meanwhile = async (a, b) => {
  await away(b);
  await waitFor('no video', 14, () => stopped(b));

  const flip = a.getByRole('button', { name: 'Flip', exact: true });

  // Only where the browser has several made-up cameras.
  if (await flip.count()) {
    await flip.click();
    await pause(1000);
    await flip.click();
    await pause(ROOM);
    check(await stopped(b), 'another camera chosen meanwhile: still nothing comes');
    await looksBack(b, 'the other camera');
    await away(b);
    await waitFor('no video', 14, () => stopped(b));
  }

  await a.getByRole('button', { name: 'Turn camera off' }).click();
  await pause(1000);
  await a.getByRole('button', { name: 'Turn camera on' }).click();
  await pause(ROOM);
  check(await stopped(b), 'the camera turned off and on: still nothing comes');
  await looksBack(b, 'after the camera changed');

  await away(b);
  await waitFor('no video', 14, () => stopped(b));
  await away(a);
  check(await waitFor('no video', 14, () => stopped(a)), 'both away: nothing comes to either');
  await looksBack(a, 'one of them back');
  check(await stopped(b), 'the other still gets none');
  await looksBack(b, 'the other back');

  if (await a.getByRole('button', { name: 'Share your screen' }).count() === 0) {
    note('no screen sharing here');

    return;
  }

  await away(b);
  await waitFor('no video', 14, () => stopped(b));
  await a.getByRole('button', { name: 'Share your screen' }).click();
  await pause(ROOM);
  check(await stopped(b), 'a screen shared meanwhile: still nothing comes');
  await looksBack(b, 'their screen');
  await away(b);
  check(await waitFor('no video', 14, () => stopped(b)), 'a shared screen stops too');
  await a.getByRole('button', { name: 'Stop sharing your screen' }).click();
  await pause(ROOM);
  check(await stopped(b), 'sharing ended meanwhile: still nothing comes');
  await looksBack(b, 'their camera again');
};

const relayLimit = async (a, b) => {
  const limits = () => inApp(a, ({ session }) => (
    session.senders.map(sender => sender.getParameters().encodings[0]).filter(e => e?.maxBitrate).length
  ));

  const route = value => inApp(a, ({ session, tuneSenders, SessionRoute, value: name }) => {
    session.route = SessionRoute[name];

    return tuneSenders(session);
  }, value);

  await away(b);
  await waitFor('no video', 14, () => stopped(b));
  await route('Relay');
  check(await limits() === 1 && await stopped(b), 'on the relay meanwhile: its limit is set, still nothing comes');
  await looksBack(b, 'through the relay');
  check(await limits() === 1, 'the limit stays');
  await route('Direct');
  check(await limits() === 0 && await comes(b), 'and goes on a direct path');
};

const moved = async (a, b) => {
  const phase = page => inApp(page, ({ session, MovePhase }) => (session.move ? MovePhase[session.move.phase] : null));

  await away(b);
  await waitFor('no video', 14, () => stopped(b));

  for (const page of [a, b]) {
    await inApp(page, ({ session, SessionRoute }) => {
      session.route = SessionRoute.Relay;
      window.oldPeer = session.peer;
    });
  }

  await inApp(a, ({ session, store, startMove }) => store.dispatch(startMove(session)));

  const both = async () => await phase(a) === 'Holding' && await phase(b) === 'Holding';

  check(await waitFor('moved', 40, both), 'the call moves to another connection meanwhile');
  await pause(1000);
  check(await stopped(b), 'on the new one still nothing comes');
  check(await comes(a), 'the one who left is seen there');
  await looksBack(b, 'on the new connection');
};

const floating = async (a, b) => {
  const pip = (page, on) => page.evaluate((value) => {
    const video = [...document.querySelectorAll('video')].find(v => !v.muted);

    Object.defineProperty(document, 'pictureInPictureElement', { configurable: true, value: value ? video : null });
    video.dispatchEvent(new Event(value ? 'enterpictureinpicture' : 'leavepictureinpicture', { bubbles: true }));
  }, on);

  await pip(b, true);
  await away(b);
  await pause(AWAY + ROOM);
  check(await comes(b), 'in a floating window: their video goes on while the app is out of sight');
  await pip(b, false);
  check(await waitFor('no video', 14, () => stopped(b)), 'the floating window closed: it stops after the 10 seconds');
  await looksBack(b, 'after the floating window');
};

const otherCalls = async (a, b) => {
  await away(b);
  await waitFor('no video', 14, () => stopped(b));
  await hangUp(a, b);
  await b.evaluate(() => window.lookBack());
  await call(a, b, 'Video call');
  check(await waitFor('both videos', 15, async () => await comes(a) && await comes(b)), 'the next call has both again');
  await hangUp(a, b);

  // Out of sight before the call starts.
  await a.getByRole('button', { name: 'Video call' }).click();
  await away(a);
  await pause(AWAY + 500);
  await b.getByRole('button', { name: 'Accept', exact: true }).click();
  await a.getByRole('button', { name: 'End', exact: true }).waitFor();
  check(await waitFor('their video', 15, () => comes(b)), 'a call answered while the caller is away: they are seen');
  await pause(ROOM);
  check(await stopped(a), 'and get no video');
  await looksBack(a, 'the caller');
  await hangUp(a, b);

  await call(a, b, 'Audio call');
  await pause(1500);

  const told = page => inApp(page, ({ store }) => !store.getState().call.watching);

  await away(b);
  await pause(AWAY + ROOM);
  check(!await told(b), 'an audio call: nobody is told about looking away');
  await a.getByRole('button', { name: 'Turn camera on' }).click();
  check(await waitFor('told', 5, () => told(b)), 'a camera turned on then is asked to pause');
  await pause(ROOM);
  check(await stopped(b), 'and nothing comes');
  await looksBack(b, 'the camera turned on meanwhile');
  await hangUp(a, b);
};

const setting = async (a, b) => {
  await hangUp(a, b);

  const box = b.getByRole('checkbox', { name: 'Pause their video when I\'m not looking' });

  const toggle = async () => {
    await b.getByRole('button', { name: 'Settings' }).click();
    await b.getByRole('button', { name: 'Calls', exact: true }).click();

    const was = await box.isChecked();

    await b.getByText('Pause their video when I\'m not looking', { exact: true }).click();
    // Back to all the settings, then out of them.
    await b.keyboard.press('Escape');
    await b.getByRole('dialog', { name: 'Settings', exact: true }).waitFor();
    await b.keyboard.press('Escape');
    await b.getByRole('dialog').waitFor({ state: 'detached' });

    return was;
  };

  // On a phone's width the settings are beside the chat list, out of the chat.
  await b.setViewportSize({ width: 1200, height: 800 });
  check(await toggle(), 'the setting is on at first');
  await call(a, b, 'Video call');
  await waitFor('both videos', 15, async () => await comes(a) && await comes(b));
  await away(b);
  await pause(AWAY + ROOM);
  check(await comes(b), 'turned off: their video goes on');
  await toggle();
  check(await waitFor('no video', 5, () => stopped(b)), 'turned on while away: it stops');
  await toggle();
  check(await waitFor('their video', 5, () => comes(b)), 'turned off while away: it is back');
  await toggle();
  await b.evaluate(() => window.lookBack());
  await hangUp(a, b);
};

// A part of the test, in a call of its own between browsers of these types: B is the one who looks away.
const inCall = (part, typeA, typeB) => async () => {
  const people = [];

  section(`${part.name}, ${typeA.name()} with ${typeB.name()}`);
  times.length = 0;

  try {
    people.push(await user(typeA, 'A'), await user(typeB, 'B'));

    const [a, b] = people.map(person => person.page);
    const failed = report.failures.length;

    await connect(a, b);
    await call(a, b, 'Video call');
    check(await waitFor('both videos', 15, async () => await comes(a) && await comes(b)), 'both videos come');
    await part(a, b);
    note(`their picture back after: ${times.join(', ')} ms`);

    if (report.failures.length > failed) {
      problem(`A's log:\n${(await log(a)).split('\n').slice(-30).join('\n')}`);
    }
  } finally {
    await Promise.all(people.map(person => person.browser.close()));
  }
};

await runParts({
  'basics chromium': inCall(basics, chromium, chromium),
  'basics webkit': inCall(basics, chromium, webkit),
  'basics webkit sending': inCall(basics, webkit, chromium),
  'meanwhile chromium': inCall(meanwhile, chromium, chromium),
  'meanwhile webkit sending': inCall(meanwhile, webkit, chromium),
  'limit chromium': inCall(relayLimit, chromium, chromium),
  'floating chromium': inCall(floating, chromium, chromium),
  'moved chromium': inCall(moved, chromium, chromium),
  'calls chromium': inCall(otherCalls, chromium, chromium),
  'setting chromium': inCall(setting, chromium, chromium),
});
