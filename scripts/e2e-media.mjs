// Two browsers connect by hand-copied codes (no relays) and test what is hard to check by hand: voice and video
// messages, the TURN file limit, and echo detection with the echo guard. It reaches into the app's modules, which
// only the dev server serves, so run it against that:
//   VITE_TURN_URL= npx vite --port 5173 --strictPort &   then   node scripts/e2e-media.mjs
// Uses the preinstalled Playwright Chromium with a fake camera, and a generated speech-like sound as the microphone.
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { report } from './report.mjs';

const URL = 'http://localhost:5173/web-rtc-chat/';
const dir = mkdtempSync(join(tmpdir(), 'e2e-media-'));

const { check, fail, finish, note } = report;

// 60 s of "syllables" (tone bursts of random pitch and length) and pauses: speech-like, and different per seed, so
// two people don't look alike to the echo detector the way two identical beeps would.
const speechWav = (seed) => {
  let state = seed;

  const random = (min, max) => {
    state = (state * 1103515245 + 12345) % 2147483648;

    return min + (state / 2147483648) * (max - min);
  };

  const rate = 48000;
  const samples = [];

  while (samples.length < 60 * rate) {
    for (let word = Math.floor(random(2, 8)); word > 0; word -= 1) {
      const length = Math.floor(random(0.1, 0.4) * rate);
      const pitch = random(100, 280);
      const loud = random(0.2, 0.6);

      for (let i = 0; i < length; i += 1) {
        const phase = (2 * Math.PI * pitch * i) / rate;
        const tone = 0.7 * Math.sin(phase) + 0.3 * Math.sin(2.2 * phase);

        samples.push(loud * Math.sin((Math.PI * i) / length) * tone);
      }

      samples.push(...new Array(Math.floor(random(0.03, 0.15) * rate)).fill(0));
    }

    samples.push(...new Array(Math.floor(random(0.5, 2.5) * rate)).fill(0));
  }

  const data = Buffer.alloc(60 * rate * 2);

  for (let i = 0; i < 60 * rate; i += 1) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
  }

  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);

  const path = join(dir, `voice-${seed}.wav`);

  writeFileSync(path, Buffer.concat([header, data]));

  return path;
};

const user = async (name, wav) => {
  const browser = await chromium.launch({
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${wav}`,
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
  const context = await browser.newContext({
    permissions: ['microphone', 'camera'],
    viewport: { width: 420, height: 800 },
  });
  const page = await context.newPage();

  page.on('pageerror', err => note(`[${name} error] ${err.message}`));
  await page.goto(URL);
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

// The app's modules, from inside the page (the dev server serves each source file at its path).
const app = (page, fn, arg) => page.evaluate(fn, arg);

// `route`: 'Direct' or 'Relay' (a SessionRoute name).
const setRoute = (page, route) => app(page, async (name) => {
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const { SessionRoute } = await import('/web-rtc-chat/src/core/webrtc/SessionRoute.ts');

  sessions.forEach((session) => {
    session.route = SessionRoute[name];
  });
}, route);

const recordButton = page => page.getByRole('button', { name: /^Record a (voice|video) message$/ });

const holdRecord = async (page, ms, slide) => {
  const box = await recordButton(page).boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(ms);

  if (slide) {
    await page.mouse.move(x + slide.x, y + slide.y, { steps: 8 });
  }

  await page.mouse.up();
};

// A finger's quick tap.
const tapRecord = page => recordButton(page).evaluate((button) => {
  const finger = { bubbles: true, pointerId: 7, pointerType: 'touch', button: 0 };

  // Nothing to capture: no finger is really down.
  button.setPointerCapture = () => undefined;
  button.dispatchEvent(new PointerEvent('pointerdown', finger));
  button.dispatchEvent(new PointerEvent('pointerup', finger));
});

const voiceCount = page => page.getByRole('button', { name: 'Play voice message' }).count();

const waitForVoices = (page, count) => page.waitForFunction(
  wanted => document.querySelectorAll('[aria-label="Play voice message"]').length === wanted,
  count,
  { timeout: 15000 },
).then(() => true, () => false);

const focusedName = page => page.evaluate(() => document.activeElement?.getAttribute('aria-label'));

// Nobody has to hold the button: a click, the keyboard and the paper clip record until Send or Cancel.
const testWithoutHolding = async (a, b) => {
  const send = a.getByRole('button', { name: 'Send', exact: true });

  const attach = async (item) => {
    await a.getByRole('button', { name: 'Attach' }).click();
    await a.getByRole('menuitem', { name: item }).click();
  };

  await recordButton(a).dblclick();
  await a.waitForTimeout(300);
  check(await send.isVisible(), 'a double-click starts it and doesn\'t send');
  check(await focusedName(a) === 'Send', 'the focus is on Send');
  await a.waitForTimeout(1200);
  await send.click();
  check(await waitForVoices(b, 1), 'a voice message recorded by a click arrives');

  await recordButton(a).focus();
  await a.keyboard.press('Enter');
  await a.waitForTimeout(1500);
  await a.keyboard.press('Tab');
  check(
    await a.evaluate(() => !document.activeElement?.closest('[inert]')
      && document.activeElement?.tagName !== 'TEXTAREA'),
    'what the bar covers is out of reach',
  );
  await a.keyboard.press('Escape');
  await a.waitForTimeout(500);
  check(await voiceCount(a) === 1 && await recordButton(a).isVisible(), 'Escape cancels one started by keyboard');

  await recordButton(a).focus();
  await a.keyboard.press('Enter');
  await a.waitForTimeout(1500);
  await a.keyboard.press('Enter');
  check(await waitForVoices(b, 2), 'Enter starts it and sends it');

  // With text written, too: it stays in the box.
  await a.locator('form textarea').fill('Not sent yet');
  await attach('Voice message');
  await a.waitForTimeout(1500);
  await send.click();
  check(await waitForVoices(b, 3), 'the paper clip\'s Voice message arrives');
  check(await a.locator('form textarea').inputValue() === 'Not sent yet', 'the text being written stays');
  check(await a.evaluate(() => document.activeElement?.tagName) === 'TEXTAREA', 'the focus goes back to it');
  await a.locator('form textarea').fill('');

  await attach('Video message');
  await a.waitForTimeout(2500);
  await send.click();
  await b.getByRole('button', { name: 'Play video message' }).waitFor({ timeout: 20000 });
  check(true, 'the paper clip\'s Video message arrives');

  // Its place by keyboard.
  const place = b.getByRole('slider', { name: 'Position in the message' }).first();

  const at = async () => (await place.getAttribute('aria-valuetext')).split(' / ');

  await place.focus();
  await b.keyboard.press('End');

  const [end, whole] = await at();

  await b.keyboard.press('Home');
  check(end === whole && (await at())[0] === '0:00', `Home and End jump in a voice message (${end} of ${whole})`);
};

const testMessages = async (a, b) => {
  await tapRecord(a);
  check(await a.getByRole('button', { name: 'Record a video message' }).isVisible(), 'a tap switches to video');
  await tapRecord(a);

  await testWithoutHolding(a, b);

  await holdRecord(a, 2000);
  check(await waitForVoices(b, 4), 'a held voice message arrives');

  await holdRecord(a, 1200, { x: -140, y: 0 });
  await a.waitForTimeout(800);
  check(await voiceCount(a) === 4, 'sliding left cancels');

  await tapRecord(a);
  await a.waitForTimeout(2700);
  await holdRecord(a, 2500);
  await b.waitForFunction(
    () => document.querySelectorAll('[aria-label="Play video message"]').length === 2,
    null,
    { timeout: 20000 },
  );
  await b.waitForTimeout(1500);

  const size = await b.evaluate(() => {
    const video = document.querySelector('video[src^="blob:"]');

    return video ? `${video.videoWidth}x${video.videoHeight}` : 'none';
  });

  check(size === '384x384', `a round video message arrives, square (${size})`);
};

// Chooses files in the composer, then sends them from the window that shows them first.
const chooseFiles = async (page, files) => {
  await page.locator('input[type=file]').setInputFiles(files);
  await page.getByRole('dialog').getByRole('button', { name: 'Send', exact: true }).click();
};

const testRelayLimit = async (a, b) => {
  const big = join(dir, 'big.bin');
  const small = join(dir, 'small.bin');

  writeFileSync(big, Buffer.alloc(11 * 1024 * 1024, 1));
  writeFileSync(small, Buffer.alloc(1024 * 1024, 2));
  await setRoute(a, 'Relay');
  await setRoute(b, 'Relay');
  await chooseFiles(a, [big, small]);
  await b.getByText('small.bin').waitFor({ timeout: 15000 });
  check(await a.getByText(/"big.bin" .* not sent: through the TURN relay/).count() === 1, 'big file refused on TURN');
  check(await b.getByText('big.bin').count() === 0, 'small file still sent on TURN');
  await setRoute(a, 'Direct');
  await setRoute(b, 'Direct');
};

// A log-like text file: many similar lines, as real logs and CSV files are.
const textFile = (name, megabytes) => {
  let text = '';

  for (let i = 0; text.length < megabytes * 1024 * 1024; i += 1) {
    const minute = String(i % 60).padStart(2, '0');

    text += `2026-11-22 12:${minute} user=${i % 97} action=send bytes=${(i * 7919) % 100000}\n`;
  }

  const path = join(dir, name);

  writeFileSync(path, text);

  return path;
};

// The file as the other side got it, as a SHA-256 of its bytes: downloaded from its bubble's menu.
const receivedHash = async (page, name) => {
  const bubble = page.locator('[data-id]', { has: page.getByRole('button', { name, exact: true }) });
  const box = await bubble.boundingBox();
  const download = page.waitForEvent('download');

  await bubble.click({ position: { x: box.width / 2, y: box.height - 4 } });
  await page.getByRole('menuitem', { name: 'Download' }).click();

  return createHash('sha256').update(readFileSync(await (await download).path())).digest('hex');
};

const testZippedFiles = async (a, b) => {
  const log5 = textFile('log-5mb.txt', 5);

  await chooseFiles(a, [log5]);
  await b.getByRole('button', { name: 'log-5mb.txt', exact: true }).waitFor({ timeout: 20000 });

  const sent = createHash('sha256').update(readFileSync(log5)).digest('hex');

  check(await receivedHash(b, 'log-5mb.txt') === sent, 'a zipped text file arrives unchanged');
  check(await b.getByText(/sent zipped/).count() > 0, 'it is shown as sent zipped');

  // 12 MB of text is over the TURN limit, but zipped it is far smaller, so it may go through the relay.
  const log12 = textFile('log-12mb.txt', 12);

  await setRoute(a, 'Relay');
  await setRoute(b, 'Relay');
  await chooseFiles(a, [log12]);
  await b.getByRole('button', { name: 'log-12mb.txt', exact: true }).waitFor({ timeout: 30000 });
  check(true, 'a 12 MB text file goes through TURN, zipped');
  await setRoute(a, 'Direct');
  await setRoute(b, 'Direct');
};

const echoState = page => app(page, async () => {
  const { store } = await import('/web-rtc-chat/src/store/store.ts');
  const { media } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const { echoGuard, echoPrompt } = store.getState().call;

  return { echoGuard, echoPrompt, mic: media.localStream?.getAudioTracks()[0]?.enabled };
});

// B sends A's own voice back to A, 350 ms later: what a phone's loudspeaker does when its echo filter fails.
const makeEcho = b => app(b, async () => {
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const session = [...sessions.values()][0];

  while (!session.remoteStream?.getAudioTracks().length) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  const context = new AudioContext();
  const delay = context.createDelay(2);
  const output = context.createMediaStreamDestination();

  delay.delayTime.value = 0.35;

  const voice = context.createMediaStreamSource(new MediaStream(session.remoteStream.getAudioTracks()));

  voice.connect(delay).connect(output);
  await session.peer.getSenders().find(sender => sender.track?.kind === 'audio')
    .replaceTrack(output.stream.getAudioTracks()[0]);
});

const call = async (a, b) => {
  await a.getByRole('button', { name: 'Audio call' }).click();
  await b.getByRole('button', { name: 'Accept' }).click();
  await a.getByRole('button', { name: 'End', exact: true }).waitFor();
};

const waitForPrompt = async (page, seconds) => {
  for (let i = 0; i < seconds; i += 1) {
    if (await page.getByRole('alertdialog').count()) {
      return true;
    }

    await page.waitForTimeout(1000);
  }

  return false;
};

const testEcho = async (a, b) => {
  await call(a, b);
  check(!await waitForPrompt(b, 25), 'no echo prompt in a normal call (25 s)');
  await makeEcho(b);
  check(await waitForPrompt(b, 25), 'echo is noticed and B is asked');
  await b.getByRole('button', { name: 'Turn on', exact: true }).click();

  const samples = [];

  for (let i = 0; i < 30; i += 1) {
    await b.waitForTimeout(100);
    samples.push((await echoState(b)).mic ? 1 : 0);
  }

  check(samples.includes(0), `echo guard closes B's microphone while A talks (${samples.join('')})`);
  await b.getByRole('button', { name: 'Turn echo guard off' }).click();
  await b.waitForTimeout(300);
  check((await echoState(b)).mic === true, 'turning the guard off opens the microphone');
  await a.getByRole('button', { name: 'End', exact: true }).click();
};

const A = await user('A', speechWav(1));
const B = await user('B', speechWav(2));

try {
  await connect(A.page, B.page);
  note('connected');
  await testMessages(A.page, B.page);
  await testRelayLimit(A.page, B.page);
  await testZippedFiles(A.page, B.page);
  await testEcho(A.page, B.page);
} catch (err) {
  fail(`crashed: ${err.stack ?? err}`);
} finally {
  await A.browser.close();
  await B.browser.close();
}

finish();
