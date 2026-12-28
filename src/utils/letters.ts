const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

// The characters of a text as people see them: an emoji made of several code points, or a letter and its marks, is one.
export const letters = (text: string): string[] => Array.from(segmenter.segment(text), ({ segment }) => segment);
