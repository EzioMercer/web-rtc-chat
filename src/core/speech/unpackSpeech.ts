import type { Speech, SpokenWord } from './types.ts';

const NUMBERS = 4;

// A saved text (see packSpeech), or null when it isn't one: it may have come with a backup. Its words must stand in it
// one after another, and be said in that order.
export const unpackSpeech = (data: string): Speech | null => {
  try {
    const { l: language, t: text, w: numbers } = JSON.parse(data) as { l?: unknown; t?: unknown; w?: unknown };

    if (typeof language !== 'string' || typeof text !== 'string' || !Array.isArray(numbers) || numbers.length % NUMBERS
      || !numbers.every(value => Number.isSafeInteger(value) && value >= 0)) {
      return null;
    }

    const words = Array.from({ length: numbers.length / NUMBERS }, (_, i): SpokenWord => {
      const [at, length, from, to] = numbers.slice(i * NUMBERS, (i + 1) * NUMBERS) as number[];

      return { at, length, from, to };
    });

    const isWhole = words.every(({ at, length, from, to }, i) => {
      const before = words[i - 1];

      return length > 0 && to >= from && at + length <= text.length
        && (!before || (at >= before.at + before.length && from >= before.from));
    });

    return isWhole ? { language, text, words } : null;
  } catch {
    return null;
  }
};
