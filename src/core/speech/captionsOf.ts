import { CAPTION_LETTERS, CAPTION_MS, CAPTION_PAUSE_MS, CAPTION_STAY_MS } from './config.ts';
import type { Caption, Speech, SpokenWord } from './types.ts';

// A sentence ends with these, and maybe a closing quote or bracket.
const SENTENCE_END = /[.!?…。！？؟।](?:["'”’»)\]」』]*)$/u;
// A shorter pause in it: a good place to break one that is too long.
const CLAUSE_END = /[,;:،、，；：—–]$/u;
// Letters as wide as two others.
const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;

// How much nearer to the middle a break after a comma counts as (of the whole).
const CLAUSE_WORTH = 0.3;

const widthOf = (text: string) => text.length + (text.match(WIDE)?.length ?? 0);

const wordsText = (text: string, words: SpokenWord[]) => {
  const last = words[words.length - 1];

  return text.slice(words[0].at, last.at + last.length);
};

// One that is too long for the screen or stays too long, in parts about as long as each other, so none is left with a
// word or two.
const fit = (text: string, words: SpokenWord[]): SpokenWord[][] => {
  const width = widthOf(wordsText(text, words));
  const parts = Math.max(
    Math.ceil(width / CAPTION_LETTERS),
    Math.ceil((words[words.length - 1].to - words[0].from) / CAPTION_MS),
  );

  if (parts < 2 || words.length < 2) {
    return [words];
  }

  const goal = Math.floor(parts / 2) / parts;
  let best = { cut: 1, off: Infinity };
  let before = 0;

  for (let cut = 1; cut < words.length; cut += 1) {
    const word = wordsText(text, [words[cut - 1]]);

    before += widthOf(text.slice(words[cut - 1].at, words[cut].at));

    const off = Math.abs(before / width - goal) - (CLAUSE_END.test(word) ? CLAUSE_WORTH : 0);

    if (off < best.off) {
      best = { cut, off };
    }
  }

  return [...fit(text, words.slice(0, best.cut)), ...fit(text, words.slice(best.cut))];
};

// What is said, cut into captions of at most about two lines: at the end of a sentence, at a pause, and where one is
// too long. Each stays a moment after its last word, unless the next one comes.
export const captionsOf = ({ text, words }: Speech): Caption[] => {
  const sentences: SpokenWord[][] = [];

  words.forEach((word, i) => {
    const before = words[i - 1];

    if (!before || word.from - before.to >= CAPTION_PAUSE_MS || SENTENCE_END.test(wordsText(text, [before]))) {
      sentences.push([]);
    }

    sentences[sentences.length - 1].push(word);
  });

  const cuts = sentences.flatMap(sentence => fit(text, sentence));

  return cuts.map((some, i) => {
    const end = some[some.length - 1].to + CAPTION_STAY_MS;

    return {
      at: some[0].at,
      length: wordsText(text, some).length,
      from: some[0].from,
      to: Math.min(end, cuts[i + 1]?.[0].from ?? end),
    };
  });
};
