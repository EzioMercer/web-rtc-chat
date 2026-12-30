import type { HeardWord, Speech } from './types.ts';

// What the engine heard, as one text with the place and time of each word. Its words come with their marks ("Hello,").
export const toSpeech = (language: string, heard: HeardWord[]): Speech => {
  const words: Speech['words'] = [];
  let text = '';

  heard.forEach(({ text: said, start, end, join }) => {
    const word = said.trim();

    if (!word) {
      return;
    }

    const at = text ? text.length + (join ? 0 : 1) : 0;
    // Never before the word before it: the engine may be a moment off.
    const from = Math.max(words.at(-1)?.from ?? 0, Math.round(start * 1000));

    text += `${text && !join ? ' ' : ''}${word}`;
    words.push({ at, length: word.length, from, to: Math.max(from, Math.round(end * 1000)) });
  });

  return { language, text, words };
};
