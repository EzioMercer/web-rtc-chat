import { describe, expect, it, vi } from 'vitest';
import { FILE_CHUNK } from '../../src/core/history/config.ts';
import { captionAt } from '../../src/core/speech/captionAt.ts';
import { captionsOf } from '../../src/core/speech/captionsOf.ts';
import { CAPTION_LETTERS, CAPTION_MS, CAPTION_STAY_MS } from '../../src/core/speech/config.ts';
import type { SpeechWorker } from '../../src/core/speech/createSpeechWorker.ts';
import { nextPiece } from '../../src/core/speech/nextPiece.ts';
import { readBytes } from '../../src/core/speech/readBytes.ts';
import { speechModels } from '../../src/core/speech/speechModels.ts';
import { SpeechState } from '../../src/core/speech/SpeechState.ts';
import { toSpeech } from '../../src/core/speech/toSpeech.ts';
import type { Begun, HeardWord, SoundPiece, Speech, TimeRange } from '../../src/core/speech/types.ts';
import { writeSound } from '../../src/core/speech/writeSound.ts';

const NONE: ReadonlySet<number> = new Set();

// Words said one after another, each this long (seconds), from `start` on.
const say = (text: string, start = 0, each = 0.3): HeardWord[] => text.split(' ')
  .map((word, i) => ({ text: word, start: start + i * each, end: start + (i + 1) * each }));

const linesOf = (heard: HeardWord[], language = 'en') => {
  const speech = toSpeech(language, heard);

  return captionsOf(speech).map(({ at, length }) => speech.text.slice(at, at + length));
};

describe('captions', () => {
  it('end with a sentence, also one in quotes, and at a pause', () => {
    expect(linesOf([
      ...say('Good morning. "Where are you?" he asked'),
      ...say('and then nothing', 9),
    ])).toEqual(['Good morning.', '"Where are you?"', 'he asked', 'and then nothing']);
  });

  it('are never longer than two lines: a longer sentence is cut into even parts, after a comma if there is one', () => {
    expect(linesOf(say('We went down to the river in the early morning, and nobody else was there with us.'))).toEqual([
      'We went down to the river in the early morning,',
      'and nobody else was there with us.',
    ]);

    // Also after an early one, rather than in the middle of what belongs together.
    expect(linesOf(
      say('Nobody else was awake, only the gulls above the water and an old man who was mending his nets.'),
    )[0]).toBe('Nobody else was awake,');

    // One word too many isn't left alone.
    const [first, second, ...rest] = linesOf(
      say('One of the largest islands of the whole archipelago is also the greenest in the world'),
    );

    expect(rest).toEqual([]);
    expect(Math.abs(first.length - second.length)).toBeLessThan(12);

    linesOf(say(Array.from({ length: 90 }, (_, n) => `word${n}`).join(' '))).forEach((line) => {
      expect(line.length).toBeLessThanOrEqual(CAPTION_LETTERS);
      expect(line.length).toBeGreaterThan(CAPTION_LETTERS / 3);
    });
  });

  it('count wide letters twice, and don\'t stay for ever while someone speaks slowly', () => {
    const chinese = [...'我们今天早上去了河边那里没有别的人只有一个老人和他的狗他一直看着水什么也没说我们坐下来等了很久很久']
      .map((text, i) => ({ text, start: i * 0.1, end: (i + 1) * 0.1, join: i > 0 }));

    linesOf(chinese, 'zh').forEach(line => expect(line.length * 2).toBeLessThanOrEqual(CAPTION_LETTERS));

    captionsOf(toSpeech('en', say('one two three four five six seven eight', 0, 1.2)))
      .forEach(({ from, to }) => expect(to - from).toBeLessThanOrEqual(CAPTION_MS + CAPTION_STAY_MS));
  });

  it('stay a moment after their last word, but never into the next one', () => {
    const said = [...say('One.'), ...say('Two.', 0.3), ...say('Three.', 60)];
    const [first, second, third] = captionsOf(toSpeech('en', said));

    expect(first).toMatchObject({ from: 0, to: 300 });
    expect(second).toMatchObject({ from: 300, to: 600 + CAPTION_STAY_MS });
    expect(third).toMatchObject({ from: 60_000, to: 60_300 + CAPTION_STAY_MS });
  });

  it('of nothing are none', () => {
    expect(captionsOf(toSpeech('en', []))).toEqual([]);
  });

  it('show at their time; where nothing is written out yet that is told from a silence', () => {
    const captions = captionsOf(toSpeech('en', [...say('One.', 1), ...say('Two.', 60)]));

    expect([0, 999, 1_000, 30_000, 60_100].map(ms => captionAt(captions, ms))).toEqual([-1, -1, 0, -1, 1]);
    expect([500, 1_100, 30_000].map(ms => captionAt(captions, ms, [{ from: 0, to: 2_000 }]))).toEqual([-1, 0, null]);
  });
});

describe('the pieces of a film', () => {
  it('are taken one after another from where it is played, then what was passed over', () => {
    const order = (wanted: (step: number) => number) => {
      const done = new Set<number>();
      const taken: number[] = [];

      let n = nextPiece(6, done, null, wanted(0));

      while (n !== null) {
        done.add(n);
        taken.push(n);
        n = nextPiece(6, done, n, wanted(taken.length));
      }

      return taken;
    };

    expect(order(() => 0)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(order(() => 3)).toEqual([3, 4, 5, 0, 1, 2]);
    // Moved on to the fifth while the first was written, then back to one that is done.
    expect(order(step => (step === 1 ? 4 : 0))).toEqual([0, 4, 5, 1, 2, 3]);
  });

  it('are none in an empty sound', () => {
    expect(nextPiece(0, NONE, null, 0)).toBeNull();
  });

  it('are read from any place of the file, each once while the next bytes are in it too', async () => {
    const bytes = Uint8Array.from({ length: FILE_CHUNK + 1_000 }, (_, i) => i % 251);
    const read = vi.fn((n: number) => Promise.resolve(bytes.slice(n * FILE_CHUNK, (n + 1) * FILE_CHUNK)));
    const at = readBytes({ size: bytes.length, read });

    expect(await at(10, 20)).toEqual(bytes.subarray(10, 20));
    expect(await at(500, 600)).toEqual(bytes.subarray(500, 600));
    expect(read).toHaveBeenCalledTimes(1);
    expect(await at(FILE_CHUNK - 5, FILE_CHUNK + 5)).toEqual(bytes.subarray(FILE_CHUNK - 5, FILE_CHUNK + 5));
    expect(read).toHaveBeenCalledTimes(2);
    await expect(at(bytes.length - 5, bytes.length + 5)).rejects.toThrow();
  });
});

// An engine that hears what the first number of a sound says: its text by `texts`, a word a second. It holds the last
// one back until more comes, as the real one does.
const fakeWorker = (texts: Record<number, string>) => {
  const log: string[] = [];
  let sound = 0;
  let clock = 0;
  let kept: HeardWord[] = [];
  let over = false;

  const worker = {
    has: () => Promise.resolve(true),
    load: () => Promise.resolve(null),
    hear: ([channel]: Float32Array[]) => {
      [sound] = channel;
      log.push(`hear ${sound}`);

      return Promise.resolve({ seconds: texts[sound] ? 6 : 0, chances: { en: 1 } });
    },
    take: ([channel]: Float32Array[]) => {
      [sound] = channel;
      log.push(`take ${sound}`);

      return Promise.resolve(null);
    },
    write: (_: string, language: string, first: boolean, onPart: (part: number, words: HeardWord[]) => void) => {
      if (over) {
        return Promise.resolve(false);
      }

      if (first) {
        clock = 0;
        kept = [];
      }

      log.push(`write ${sound} ${language}${first ? ' first' : ''}`);

      const words = [...kept, ...say(texts[sound] ?? '', clock, 1).filter(({ text }) => text)];

      kept = words.splice(-1);
      clock += 60;
      onPart(1, words);

      return Promise.resolve(true);
    },
    finish: () => {
      const words = kept;

      kept = [];
      log.push('finish');

      return Promise.resolve(words);
    },
    stop: () => {
      over = true;

      return Promise.resolve(null);
    },
    end: () => undefined,
  };

  return { worker: worker as unknown as SpeechWorker, log };
};

const piecesOf = (count: number): SoundPiece[] => Array.from({ length: count }, (_, n) => (
  { from: n * 60, read: () => Promise.resolve([Float32Array.of(n)]) }
));

const MODELS = [{ name: 'en', size: 1, hash: '', languages: ['en'] }];
const OPTIONS = { usual: ['en'], models: MODELS, have: new Set(['en']), isOver: () => false };

describe('writing out a film', () => {
  it('goes piece by piece as one text, and reads none twice', async () => {
    vi.spyOn(speechModels, 'read').mockResolvedValue(new Blob());

    const { worker, log } = fakeWorker({ 0: 'one two', 1: 'three four', 2: 'five.' });
    const drafts: [Speech, TimeRange[]][] = [];
    const parts: number[] = [];
    const written = await writeSound(worker, piecesOf(3), {
      ...OPTIONS,
      onPart: part => parts.push(part),
      onDraft: (speech, ranges) => drafts.push([speech, ranges]),
    });

    expect(log).toEqual([
      'hear 0',
      'hear 1',
      'take 0',
      'write 0 en first',
      'take 1',
      'write 1 en',
      'take 2',
      'write 2 en',
      'finish',
    ]);
    expect(written).toMatchObject({ state: SpeechState.Written, speech: { text: 'one two three four five.' } });
    expect(parts).toEqual([1 / 3, 2 / 3, 1]);
    expect(drafts.map(([{ text }, ranges]) => [text, ranges])).toEqual([
      ['one', [{ from: 0, to: 1_000 }]],
      ['one two three', [{ from: 0, to: 61_000 }]],
      ['one two three four', [{ from: 0, to: 62_000 }]],
    ]);
  });

  it('begins where it is played, and puts what was before it in its place', async () => {
    const { worker, log } = fakeWorker({ 0: 'first.', 1: 'second.', 2: 'third.' });
    const ranges: TimeRange[][] = [];
    const written = await writeSound(worker, piecesOf(3), {
      ...OPTIONS,
      wanted: () => 2,
      onDraft: (_, now) => ranges.push(now),
    });

    expect(log.filter(line => !line.startsWith('hear'))).toEqual([
      'take 2',
      'write 2 en first',
      'finish',
      'take 0',
      'write 0 en first',
      'take 1',
      'write 1 en',
      'finish',
    ]);
    expect(written).toMatchObject({ speech: { text: 'first. second. third.' } });
    expect(written && 'speech' in written && written.speech.words.map(({ from }) => from))
      .toEqual([0, 60_000, 120_000]);
    // The last piece ends with the sound.
    expect(ranges.at(-1)).toEqual([{ from: 120_000, to: Number.MAX_SAFE_INTEGER }, { from: 0, to: 1_000 }]);
  });

  it('listens until someone speaks, and doesn\'t write out what is silent', async () => {
    const { worker, log } = fakeWorker({ 2: 'at last.', 3: 'more.' });

    expect(await writeSound(worker, piecesOf(4), OPTIONS)).toMatchObject({ speech: { text: 'at last. more.' } });
    expect(log).toEqual([
      'hear 0',
      'hear 1',
      'hear 2',
      'hear 3',
      'take 2',
      'write 2 en first',
      'take 3',
      'write 3 en',
      'finish',
    ]);
  });

  it('says when nobody speaks, and which language isn\'t here', async () => {
    expect(await writeSound(fakeWorker({}).worker, piecesOf(2), OPTIONS))
      .toMatchObject({ state: SpeechState.Written, speech: { text: '', words: [] } });
    expect(await writeSound(fakeWorker({}).worker, [], OPTIONS))
      .toMatchObject({ state: SpeechState.Written, speech: { text: '' } });
    expect(await writeSound(fakeWorker({ 0: 'hello' }).worker, piecesOf(1), { ...OPTIONS, have: new Set() }))
      .toMatchObject({ state: SpeechState.Missing, language: 'en' });
  });

  it('goes on where it was stopped, with no word lost or written twice', async () => {
    const texts = { 0: 'one two', 1: 'three four', 2: 'five six', 3: 'seven.' };
    const begun: Begun = { language: null, runs: [], done: new Set(), silent: [] };
    let pieces = 0;

    expect(await writeSound(fakeWorker(texts).worker, piecesOf(4), {
      ...OPTIONS,
      begun,
      onPart: () => {
        pieces += 1;
      },
      isOver: () => pieces > 1,
    })).toBeNull();

    // The engine had held "four" back: the second piece is written again.
    const { worker, log } = fakeWorker(texts);
    const drafts: string[] = [];

    expect(await writeSound(worker, piecesOf(4), {
      ...OPTIONS,
      begun,
      onDraft: ({ text }) => drafts.push(text),
    })).toMatchObject({ speech: { language: 'en', text: 'one two three four five six seven.' } });
    expect(log).toEqual([
      'take 1',
      'write 1 en first',
      'take 2',
      'write 2 en',
      'take 3',
      'write 3 en',
      'finish',
    ]);
    expect(drafts[0]).toBe('one two');
  });

  it('waits before each piece, and stops when it is over', async () => {
    const { worker, log } = fakeWorker({ 0: 'one', 1: 'two', 2: 'three' });
    let waited = 0;

    expect(await writeSound(worker, piecesOf(3), {
      ...OPTIONS,
      wait: () => {
        waited += 1;

        return Promise.resolve();
      },
      isOver: () => waited > 3,
    })).toBeNull();
    // Two were heard, one written.
    expect(log.filter(line => line.startsWith('write'))).toEqual(['write 0 en first']);
  });
});
