import type { Frame } from '../../chat/types.ts';

// A smaller copy of a chosen file, and its size in pixels.
export type Smaller = { file: File; frame: Frame };

// A smaller copy being made (see smallerOf).
export type Making = {
  // The copy; null: the file is sent as it is (see smallerOf).
  done: Promise<Smaller | null>;
  // What `done` gave; undefined until it did.
  result?: Smaller | null;
  // It isn't wanted any more: what is left to do isn't done, and `done` gives null.
  stop: () => void;
};

// What the photo worker answers (see makeSmallerPhoto).
export type SmallerPhoto = { blob: Blob; frame: Frame };
