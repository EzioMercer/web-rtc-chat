import { createHash } from 'node:crypto';

// What the speech engine's worker does (see src/core/speech/speechWorker.ts), without an engine: it knows each sound by
// its length, and the minutes of a film by their tone (see makeFilm). Runs in the worker; `sounds` and `pace` are
// written in below.
const fakeWorker = (sounds, pace) => {
  const [START, LOAD, HEAR, WRITE, STOP, HAS, TAKE, FINISH] = [0, 1, 2, 3, 4, 5, 6, 7];
  const RATE = 16_000;
  const loaded = new Set();
  let heard = null;
  let seconds = 0;
  let stopped = false;
  // Of the text being written: how much of the sound came before this piece, and the last word, held back until more
  // comes, as the engine does.
  let before = 0;
  let held = [];

  const take = ([sound]) => {
    // How often it goes up through zero in its middle second.
    const middle = sound.subarray(sound.length / 2, sound.length / 2 + RATE);
    const hertz = middle.reduce((count, value, i) => count + (i && middle[i - 1] < 0 && value >= 0 ? 1 : 0), 0);

    seconds = sound.length / RATE;

    const found = sounds[Math.round(seconds)];

    heard = Array.isArray(found) ? found[Math.round((hertz - 330) / 100)] : found;
  };

  const write = async (id, language, first) => {
    const words = heard ? (heard.as?.[language] ?? heard.words).split(' ') : [];
    // Half a second of silence at both ends.
    const each = (seconds - 1) / words.length;

    stopped = false;

    if (first) {
      before = 0;
      held = [];
    }

    for (let i = 0; i < words.length; i += 1) {
      await (pace ? new Promise(resolve => setTimeout(resolve, pace)) : null);

      if (stopped) {
        return false;
      }

      self.postMessage({ id, part: (i + 1) / words.length, words: held });
      held = [{ text: words[i], start: before + 0.5 + i * each, end: before + 0.5 + (i + 0.8) * each }];
    }

    before += seconds;

    return true;
  };

  const finish = () => {
    const words = held;

    held = [];

    return words;
  };

  const answer = (id, request) => {
    switch (request.op) {
      case START:
        return null;
      case LOAD:
        loaded.add(request.name);

        return null;
      case HAS:
        return loaded.has(request.name);
      case HEAR:
        take(request.sound);

        return { seconds: heard ? seconds : 0, chances: heard ? { [heard.language]: 0.9 } : {} };
      case WRITE:
        return write(id, request.language, request.first);
      case TAKE:
        take(request.sound);

        return null;
      case FINISH:
        return finish();
      case STOP:
        stopped = true;

        return null;
    }
  };

  self.onmessage = async ({ data: { id, request } }) => self.postMessage({ id, answer: await answer(id, request) });
};

const MODELS = ['en-ru-uk', 'tr-az', 'fr-de', 'zh', 'ja', 'ar'];
const FILES = [
  ['silero_vad.onnx.gz', 1.9],
  ['tinylid.bin.gz', 3.9],
  ...MODELS.map((name, i) => [`${name}.tzf.gz`, 31 + i]),
];

// Writing out speech without the real engine and its 40 MB: for `context`, before the app opens. `sounds`: what is said
// in a sound of so many seconds, { 6: { language: 'en', words: 'See you there', as: { de: … } } } (`as`: what it is
// taken for in another language), or a list of these for the minutes of a film; in one that isn't there nobody speaks.
// `pace`: ms a word takes to be written. Returns what Hugging Face was asked for (`asked`), and what goes wrong there:
// `down`, `broken` (files arrive changed), `hold` (a promise its files wait for).
export const fakeSpeech = async (context, sounds, { pace = 0 } = {}) => {
  const site = { asked: [], down: false, broken: false, hold: null };
  // A byte here for each 1000 in the real one.
  const files = Object.fromEntries(FILES.map(([name, mb]) => [name, Buffer.alloc(mb * 1000, name)]));
  const list = Object.entries(files).map(([name, file]) => ({
    type: 'file',
    path: `models/${name}`,
    size: file.length,
    lfs: { oid: createHash('sha256').update(file).digest('hex') },
  }));

  await context.route('**/assets/speechWorker*.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: `(${fakeWorker})(${JSON.stringify(sounds)}, ${pace});`,
  }));
  await context.route(/^https:\/\/huggingface\.co\//, async (route) => {
    const headers = { 'access-control-allow-origin': '*' };
    const name = route.request().url().split('/').at(-1);

    site.asked.push(name);

    if (site.down) {
      await route.abort('internetdisconnected');

      return;
    }

    if (name === 'models') {
      await route.fulfill({ json: list, headers });

      return;
    }

    await site.hold;
    await route.fulfill({
      body: site.broken ? Buffer.from(files[name].toReversed()) : files[name],
      contentType: 'application/gzip',
      headers,
    }).catch(() => undefined);
  });

  return site;
};
