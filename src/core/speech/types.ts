import type { Span } from '../search/types.ts';
import type { SpeechState } from './SpeechState.ts';

// A word as the engine gives it: when it is said (seconds), and whether it goes on from the one before it without a
// space (Chinese characters, Khmer syllables).
export type HeardWord = { text: string; start: number; end: number; join?: boolean };

// A stretch of a sound, in ms from its start.
export type TimeRange = { from: number; to: number };

// A word of a text written out: where it stands there (in UTF-16 units) and when it is said.
export type SpokenWord = TimeRange & { at: number; length: number };

// A part of a text shown while it is said, and a moment longer: a caption of a video.
export type Caption = TimeRange & Span;

// A stretch of a sound to be written out: where it begins (seconds), and what reads it, SPEECH_RATE samples a second,
// each channel on its own.
export type SoundPiece = { from: number; read: () => Promise<Float32Array<ArrayBuffer>[]> };

// A stretch of a sound written out without a break: its first piece, its last, and what is said in it, by the time of
// the whole sound. `closed`: the engine has given all its words.
export type Run = { from: number; last: number; words: HeardWord[]; closed: boolean };

// How far the writing out of a sound is, to go on with it later: its language (null: not heard yet), the pieces that
// are done, and those of them nobody speaks in.
export type Begun = { language: string | null; runs: Run[]; done: Set<number>; silent: number[] };

// What is said in a sound, written out on this device. The words are in the order of the text and of the time.
export type Speech = { language: string; text: string; words: SpokenWord[] };

// What is saved of a sound's words, under its content's id, so messages with the same content share it: `language` as
// it was heard or chosen ('' when it wasn't), `data` the text and its words when written (see packSpeech), else ''.
export type SpeechRow = { state: SpeechState; language: string; data: string };

// A file on Hugging Face: its name there, its size and SHA-256.
export type SpeechFile = { name: string; size: number; hash: string };

// A file that writes out these languages (their codes: "ru", "az").
export type SpeechModel = SpeechFile & { languages: string[] };

// Everything there is to download: what every language needs (see VOICE_FILE), and the languages.
export type ModelList = { helpers: SpeechFile[]; models: SpeechModel[] };

// What a sound's language may be: how likely each is (0 to 1), as it sounds.
export type Chances = Record<string, number>;

// What of a device decides how many sounds are written out at once (see workerLimit). `memory`: GB, where the browser
// says it.
export type DeviceFacts = { cores: number; phone: boolean; memory?: number };

// The battery, where the browser tells: how full (0 to 1), and whether it charges.
export type Power = { level: number; charging: boolean };

// A file on this device: the id its content is saved under, encrypted like any file, and how much it is.
export type SavedFile = { id: string; size: number; count: number; hash: string };

// What is saved about them: the files here, by name, and the last list of what there is, for when it can't be asked
// for (`asked`: when it was).
export type SavedModels = { files: Record<string, SavedFile>; list?: ModelList; asked?: number };
