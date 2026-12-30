import { describe, expect, it } from 'vitest';
import { HELPER_FILES, LANGUAGE_FILE, VOICE_FILE } from '../../src/core/speech/config.ts';
import { guessLanguage } from '../../src/core/speech/guessLanguage.ts';
import { mayWriteOut } from '../../src/core/speech/mayWriteOut.ts';
import { modelFor } from '../../src/core/speech/modelFor.ts';
import { packSpeech } from '../../src/core/speech/packSpeech.ts';
import { readModelList } from '../../src/core/speech/readModelList.ts';
import { saidIn } from '../../src/core/speech/saidIn.ts';
import { timeOf } from '../../src/core/speech/timeOf.ts';
import { toSpeech } from '../../src/core/speech/toSpeech.ts';
import { tuneWorkers } from '../../src/core/speech/tuneWorkers.ts';
import type { SpeechModel } from '../../src/core/speech/types.ts';
import { unpackSpeech } from '../../src/core/speech/unpackSpeech.ts';
import { usualLanguages } from '../../src/core/speech/usualLanguages.ts';
import { wordAt } from '../../src/core/speech/wordAt.ts';
import { workerLimit } from '../../src/core/speech/workerLimit.ts';

const HASH = 'a'.repeat(64);
const NONE: ReadonlySet<string> = new Set();

const model = (languages: string): SpeechModel => (
  { name: `${languages}.tzf.gz`, size: 1, hash: HASH, languages: languages.split('-') }
);

const MODELS = ['en-de', 'en-ru-uk', 'ru-kk', 'tr-az', 'de'].map(model);

// "Hello, you there." with a pause after "you".
const SPEECH = toSpeech('en', [
  { text: 'Hello,', start: 0.5, end: 1 },
  { text: 'you', start: 1, end: 1.2 },
  { text: 'there.', start: 3, end: 3.4 },
]);

describe('a text and its words', () => {
  it('has each word\'s place and time', () => {
    expect(SPEECH).toEqual({
      language: 'en',
      text: 'Hello, you there.',
      words: [
        { at: 0, length: 6, from: 500, to: 1_000 },
        { at: 7, length: 3, from: 1_000, to: 1_200 },
        { at: 11, length: 6, from: 3_000, to: 3_400 },
      ],
    });
  });

  it('joins what is written without spaces, leaves out what is empty, and never goes back in time', () => {
    const { text, words } = toSpeech('zh', [
      { text: '你', start: 1, end: 2 },
      { text: ' ', start: 2, end: 2 },
      { text: '好', start: 0.9, end: 0.95, join: true },
    ]);

    expect(text).toBe('你好');
    expect(words.map(({ at, from, to }) => [at, from, to])).toEqual([[0, 1_000, 2_000], [1, 1_000, 1_000]]);
  });

  it('says which word is being said', () => {
    expect([0, 499, 500, 999, 1_000, 2_500, 3_000, 9_999].map(ms => wordAt(SPEECH, ms)))
      .toEqual([-1, -1, 0, 0, 1, 1, 2, 2]);
    expect(wordAt(toSpeech('en', []), 5)).toBe(-1);
  });

  it('goes from words to their time and back', () => {
    expect(timeOf(SPEECH, { at: 8, length: 5 })).toEqual({ from: 1_000, to: 3_400 });
    expect(timeOf(SPEECH, { at: 6, length: 1 })).toBeNull();
    expect(saidIn(SPEECH, { from: 1_000, to: 3_400 })).toEqual({ at: 7, length: 10 });
    // As another model hears it: a little earlier, a little shorter.
    expect(saidIn(SPEECH, { from: 940, to: 3_300 })).toEqual({ at: 7, length: 10 });
    expect(saidIn(SPEECH, { from: 1_300, to: 2_900 })).toBeNull();
  });

  it('is saved and read again, and nothing else is read', () => {
    expect(unpackSpeech(packSpeech(SPEECH))).toEqual(SPEECH);
    expect(unpackSpeech(packSpeech(toSpeech('en', [])))).toEqual({ language: 'en', text: '', words: [] });

    for (const odd of [
      '',
      'null',
      '{}',
      '[]',
      '{"l":"en","t":"hi","w":[0,2,0]}',
      '{"l":"en","t":"hi","w":[0,3,0,1]}',
      '{"l":"en","t":"hi","w":[0,2,5,1]}',
      '{"l":"en","t":"hi","w":[0,0,0,1]}',
      '{"l":"en","t":"hi","w":[0,2,-1,1]}',
      '{"l":"en","t":"hi you","w":[3,3,0,1,0,2,1,2]}',
      '{"l":"en","t":"hi you","w":[0,2,5,6,3,3,1,2]}',
      '{"l":1,"t":"hi","w":[]}',
    ]) {
      expect(unpackSpeech(odd), odd).toBeNull();
    }
  });
});

describe('the languages', () => {
  const entry = (path: string, size = 5, oid: unknown = HASH) => ({ type: 'file', path, size, lfs: { oid } });

  const helpers = HELPER_FILES.map(name => entry(`models/${name}`));

  it('are read from the list, without what this version doesn\'t know', () => {
    const list = readModelList([
      ...helpers,
      entry('models/en-ru-uk.tzf.gz'),
      entry('models/yue.tzf.gz'),
      entry('models/readme.md'),
      entry('models/fr.tzf2.gz'),
      entry('../de.tzf.gz'),
      entry('models/it.tzf.gz', 1e12),
      entry('models/es.tzf.gz', 5, 'short'),
      { path: 'models/pt.tzf.gz', size: 5 },
      null,
      'text',
    ]);

    expect(list?.helpers.map(({ name }) => name).toSorted()).toEqual([VOICE_FILE, LANGUAGE_FILE].toSorted());
    expect(list?.models.map(({ languages }) => languages)).toEqual([['en', 'ru', 'uk'], ['yue']]);
  });

  it('are no list without what every language needs', () => {
    expect(readModelList([helpers[0], entry('models/fr.tzf.gz')])).toBeNull();
    expect(readModelList(helpers)).toBeNull();
    expect(readModelList({ error: 'gone' })).toBeNull();
    expect(readModelList(null)).toBeNull();
  });

  it('each have the file that suits the others spoken here best, the one here already first', () => {
    const file = (...args: Parameters<typeof modelFor>) => modelFor(...args)?.languages.join('-');

    expect(file('en', MODELS, NONE)).toBe('en-ru-uk');
    expect(file('en', MODELS, new Set(['en-de.tzf.gz']))).toBe('en-de');
    expect(file('ru', MODELS, NONE)).toBe('ru-kk');
    expect(file('ru', MODELS, NONE, ['uk'])).toBe('en-ru-uk');
    expect(file('de', MODELS, NONE)).toBe('de');
    expect(file('az-Cyrl', MODELS, NONE)).toBe('tr-az');
    expect(file('fr', MODELS, NONE)).toBeUndefined();
  });

  it('usual here are the app\'s own and those often written out', () => {
    expect(usualLanguages('az', {}, {})).toEqual(['az']);
    expect(usualLanguages('az', { ru: 3 }, { ru: 60, en: 30, fr: 2 })).toEqual(['az', 'ru', 'en']);
    expect(usualLanguages('en', { fr: 1 }, { 'uz-Cyrl': 9 })).toEqual(['en', 'fr', 'uz']);
  });

  it('are guessed for the usual ones when it is unsure, and for what is clearly heard', () => {
    expect(guessLanguage({ tr: 0.5, az: 0.3, ru: 0.2 }, ['az', 'ru'])).toBe('az');
    expect(guessLanguage({ zh: 0.98, az: 0.02 }, ['az', 'ru'])).toBe('zh');
    expect(guessLanguage({}, ['az'])).toBeNull();
  });
});

describe('the workers', () => {
  it('are as many as the device may have', () => {
    expect(workerLimit({ cores: 8, phone: true })).toBe(2);
    expect(workerLimit({ cores: 2, phone: true })).toBe(1);
    expect(workerLimit({ cores: 8, phone: false })).toBe(4);
    expect(workerLimit({ cores: 4, phone: false, memory: 8 })).toBe(2);
    expect(workerLimit({ cores: 1, phone: false })).toBe(1);
    expect(workerLimit({ cores: 16, phone: false, memory: 2 })).toBe(1);
  });

  // Writes out 10 seconds of sound a time, `speeds[n]` of them a second with n + 1 workers.
  const settle = (limit: number, speeds: number[]) => {
    const tuner = tuneWorkers(limit);
    let at = 0;

    tuner.began(at);

    for (let i = 0; i < 100; i += 1) {
      at += 10_000 / speeds[tuner.count() - 1];
      tuner.wrote(10, at);
    }

    return tuner.count();
  };

  it('are only as many as make it faster', () => {
    expect(settle(4, [10, 19, 27, 34])).toBe(4);
    expect(settle(4, [10, 19, 20, 20])).toBe(2);
    expect(settle(2, [10, 10.5])).toBe(1);
    expect(settle(1, [10])).toBe(1);
  });

  it('begin with one', () => {
    expect(tuneWorkers(4).count()).toBe(1);
  });

  it('wait for power where the browser tells of it', () => {
    expect(mayWriteOut(null, true)).toBe(true);
    expect(mayWriteOut({ level: 0.5, charging: false }, false)).toBe(true);
    expect(mayWriteOut({ level: 0.5, charging: false }, true)).toBe(false);
    expect(mayWriteOut({ level: 0.1, charging: false }, false)).toBe(false);
    expect(mayWriteOut({ level: 0.1, charging: true }, true)).toBe(true);
  });
});
