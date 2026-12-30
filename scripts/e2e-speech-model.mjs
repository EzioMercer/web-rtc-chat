// The real speech engine: a first text with what it needs downloaded from Hugging Face (about 40 MB), so it needs the
// internet and says whether the list there is still one this version reads. A recording in fixtures/ is written out in
// Chromium and compared with what is said in it, word by word with their times; its language is heard, not told. Then
// the captions of a sound file of more than a minute: the same sentence again and again, one of them across the end of
// the first piece, none of it lost there.
//   npm run e2e -- speech-model
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { newUser } from './lib/newUser.mjs';
import { messages } from './lib/messages.mjs';
import { runParts } from './lib/runParts.mjs';
import { sendNotes } from './lib/sendNotes.mjs';
import { shot } from './lib/shot.mjs';
import { waitFor } from './lib/waitFor.mjs';
import { report } from './report.mjs';

// From FLEURS (see fixtures/README.md).
const SAID = 'The East African Islands are in the Indian Ocean off the eastern coast of Africa';
const SECONDS = 4.44;

const { check, note, section } = report;

const plain = text => text.toLowerCase().replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean);

const real = async () => {
  section('the real engine');

  const device = { width: 1000, height: 760 };
  const { browser, page } = await newUser(chromium, 'Chromium', { device, locale: 'en-GB' });
  const buffer = readFileSync(join(import.meta.dirname, 'fixtures/said-en.webm'));

  await page.getByRole('button', { name: /^Notes/ }).first().click();
  await sendNotes(page, 'notes', [{ name: 'said-en.webm', mimeType: 'audio/webm', buffer, seconds: SECONDS }]);
  await page.getByRole('button', { name: 'Show text' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Download' }).click();

  const speechOf = async () => (await messages(page, 'notes')).find(message => message.note)?.speech;

  await waitFor('the text', 180, async () => Boolean(await speechOf()));

  const { language, text, words } = await speechOf() ?? { text: '', words: [] };
  const right = plain(text).filter(word => plain(SAID).includes(word)).length;

  note(text);
  check(language === 'en', `its language is heard: ${language}`);
  check(right >= plain(SAID).length - 1, `it writes what is said: ${text}`);
  check(words.every(({ at, length }) => /\S/.test(text.slice(at, at + length))), 'each word has its place in the text');
  check(
    words.every(({ from }, i) => from >= (words[i - 1]?.from ?? 0)) && words.at(-1)?.to <= (SECONDS + 0.5) * 1000,
    'and its time in the sound',
  );
  await shot(page, 'real');

  section('captions of a file read by pieces');

  const TIMES = 16;
  const wave = await page.evaluate(async ({ base64, times }) => {
    const RATE = 16_000;
    const bytes = Uint8Array.from(atob(base64), letter => letter.charCodeAt(0));
    const once = (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes.buffer)).getChannelData(0);
    const samples = Int16Array.from({ length: once.length * times }, (_, i) => once[i % once.length] * 32_767);
    const head = new DataView(new ArrayBuffer(44));

    [[0, 'RIFF'], [8, 'WAVEfmt '], [36, 'data']].forEach(([at, word]) => [...word].forEach((letter, i) => (
      head.setUint8(at + i, letter.charCodeAt(0)))));
    [[4, 36 + samples.byteLength], [16, 16], [24, RATE], [28, RATE * 2], [40, samples.byteLength]]
      .forEach(([at, value]) => head.setUint32(at, value, true));
    [[20, 1], [22, 1], [32, 2], [34, 16]].forEach(([at, value]) => head.setUint16(at, value, true));

    return new Promise((resolve) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(new Blob([head, samples]));
    });
  }, { base64: buffer.toString('base64'), times: TIMES });

  await sendNotes(page, 'notes', [{ name: 'long.wav', mimeType: 'audio/wav', buffer: Buffer.from(wave, 'base64') }]);

  const player = page.getByRole('group', { name: 'long.wav', exact: true });

  await player.getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'Show captions' }).click();

  const longOf = async () => (await messages(page, 'notes')).find(({ name }) => name === 'long.wav')?.speech;

  await waitFor('its text', 120, async () => Boolean(await longOf()));

  const long = await longOf() ?? { text: '', words: [] };
  const said = plain(long.text).length / plain(SAID).length;

  note(long.text);
  check(Math.abs(said - TIMES) < 0.5, `every sentence once: ${said.toFixed(1)} of ${TIMES}`);
  check(
    plain(long.text).filter(word => word === 'ocean').length === TIMES,
    'also the one across the end of a piece',
  );
  check(long.words.every(({ from }, i) => from >= (long.words[i - 1]?.from ?? 0)), 'in the order of time');
  check(long.words.at(-1)?.to <= (TIMES * SECONDS + 1) * 1000, 'none after its end');
  await browser.close();
};

await runParts({ real });
