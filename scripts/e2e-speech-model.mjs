// The real speech engine: a first text with what it needs downloaded from Hugging Face (about 40 MB), so it needs the
// internet and says whether the list there is still one this version reads. A recording in fixtures/ is written out in
// Chromium and compared with what is said in it, word by word with their times; its language is heard, not told.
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
  await browser.close();
};

await runParts({ real });
