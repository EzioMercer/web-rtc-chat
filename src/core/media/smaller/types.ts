import type { Frame } from '../../chat/types.ts';
import type { BlobRow } from '../../storage/engineTypes.ts';
import type { Outlook } from './Outlook.ts';

// A smaller copy of a chosen file, or the file itself when it goes as it is (then without its size in pixels). Its
// content is in memory (`content`), or saved already (`row`, see attachWritten).
export type Smaller = {
  name: string;
  size: number;
  mime: string;
  frame?: Frame;
  content?: Blob;
  row?: BlobRow;
};

// A smaller copy being made (see smallerPhoto, smallerVideo).
export type Making = {
  // The copy; null: the file is sent as it is. Rejects when it was to be made and couldn't be (a video only).
  done: Promise<Smaller | null>;
  // It isn't wanted any more: what is left to do isn't done, and `done` gives null.
  stop: () => void;
};

// What will become of a chosen file, and how many bytes it will have (a video's are only about right).
export type Preview = { outlook: Outlook; bytes: number };

// What the photo worker answers (see makeSmallerPhoto).
export type SmallerPhoto = { blob: Blob; frame: Frame };

// A video, as the way it will be made smaller depends on it: its size as it is shown, how long it is, how many pictures
// it has a second.
export type VideoFacts = { frame: Frame; seconds: number; fps: number };

// How a video is made smaller, and how many bytes that will be, about. Without `fps` it keeps all its pictures.
export type VideoPlan = { frame: Frame; rate: number; fps?: number; bytes: number };

// What the video worker is asked: to look at a video (it answers with a Preview), or to make it smaller (with its size
// in pixels, having told the page each piece).
export type VideoQuestion = { file: Blob; make: boolean };

// What the video worker says while it makes one smaller: how far it is, or a piece of the new file (see cutPieces).
export type VideoTold = { percent: number } | { n: number; piece: Uint8Array<ArrayBuffer>; last: boolean };
