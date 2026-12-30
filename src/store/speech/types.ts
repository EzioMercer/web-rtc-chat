import type { TextRef } from '../../core/i18n/types.ts';
import type { ModelList } from '../../core/speech/types.ts';

// A message with a sound, in its chat.
export type NoteRef = { chat: string; id: string };

// What is being done for a message's text.
export enum SpeechStep {
  // Its language's file comes.
  Downloading,
  // It is being written out, or waits for that.
  Writing,
}

// `part`: how much of it is done (0 to 1).
export type SpeechWork = { step: SpeechStep; part: number };

// Why a message asked for has no text: it is in a language that isn't on this device (or that nothing can write out
// yet), or it failed.
export type SpeechTrouble = { missing: string } | { error: TextRef };

// The text of what is said in voice messages (see core/speech). Not saved.
export type SpeechState = {
  // The speech engine's files on this device, with their sizes, by name; null: not looked yet.
  here: Record<string, number> | null;
  // What there is to download, as last heard; null: never.
  list: ModelList | null;
  // The files coming now, by name, and how much of each has.
  downloads: Record<string, number>;
  // By message (see memoryFileKey).
  work: Record<string, SpeechWork>;
  trouble: Record<string, SpeechTrouble>;
  // The message whose text needs the first download, which the user is asked about.
  asked: NoteRef | null;
  // The message whose language is being chosen.
  choosing: NoteRef | null;
  // Writing out by itself waits until the user lets it go on (or the next start).
  paused: boolean;
  // One more each time a text was written or taken away: what counts them looks again.
  changes: number;
};
