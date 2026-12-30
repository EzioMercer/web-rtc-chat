import type { Speech } from './types.ts';

// A text and its words as saved (see SpeechRow): the words as one list of numbers, four each, as there are hundreds.
export const packSpeech = ({ language, text, words }: Speech): string => JSON.stringify({
  l: language,
  t: text,
  w: words.flatMap(({ at, length, from, to }) => [at, length, from, to]),
});
