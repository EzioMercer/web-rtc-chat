import { createHash } from 'node:crypto';

// What the speech engine's worker does (see src/core/speech/speechWorker.ts), without an engine: it knows each sound by
// its length. Runs in the worker; `sounds` and `pace` are written in below.
const fakeWorker = (sounds, pace) => {
  const [START, LOAD, HEAR, WRITE, STOP, HAS] = [0, 1, 2, 3, 4, 5];
  const loaded = new Set();
  let heard = null;
  let seconds = 0;
  let stopped = false;

  const write = async (id, language) => {
    const words = (heard.as?.[language] ?? heard.words).split(' ');
    // Half a second of silence at both ends.
    const each = (seconds - 1) / words.length;

    stopped = false;

    for (let i = 0; pace && i < words.length && !stopped; i += 1) {
      await new Promise(resolve => setTimeout(resolve, pace));
      self.postMessage({ id, part: (i + 1) / words.length });
    }

    return stopped
      ? null
      : words.map((text, i) => ({ text, start: 0.5 + i * each, end: 0.5 + (i + 0.8) * each }));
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
        seconds = request.sound[0].length / 16_000;
        heard = sounds[Math.round(seconds)];

        return { seconds: heard ? seconds : 0, chances: heard ? { [heard.language]: 0.9 } : {} };
      case WRITE:
        return write(id, request.language);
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
// taken for in another language); in one that isn't there nobody speaks. `pace`: ms a word takes to be written. Returns
// what Hugging Face was asked for (`asked`), and what goes wrong there: `down`, `broken` (files arrive changed), `hold`
// (a promise its files wait for).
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
