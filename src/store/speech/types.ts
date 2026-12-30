import type { TextRef } from '../../core/i18n/types.ts';
import type { ModelList, Speech, TimeRange } from '../../core/speech/types.ts';

// A message with a sound, in its chat. `tab`: asked about in the tab it is played in, where its windows open then.
export type NoteRef = { chat: string; id: string; tab?: boolean };

// What is being done for a message's text.
export enum SpeechStep {
  // Its language's file comes.
  Downloading,
  // It is being written out, or waits for that.
  Writing,
  // A film's goes on once the call is over.
  AfterCall,
}

// `part`: how much of it is done (0 to 1).
export type SpeechWork = { step: SpeechStep; part: number };

// Why a message asked for has no text: it is in a language that isn't on this device (or that nothing can write out
// yet), or it failed.
export type SpeechTrouble = { missing: string } | { error: TextRef };

// The captions of a video or sound file, once turned on: its text, if there is one yet. `written`: while that still
// grows, the stretches of the sound it is of.
export type CaptionsState = { speech: Speech | null; written?: TimeRange[] };

// The text of what is said in voice messages, and in videos and sound files (see core/speech). Not saved.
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
  // Whose captions are on, by message.
  captions: Record<string, CaptionsState>;
  // The message whose text needs the first download, which the user is asked about.
  asked: NoteRef | null;
  // The message whose language is being chosen.
  choosing: NoteRef | null;
  // Writing out by itself waits until the user lets it go on (or the next start).
  paused: boolean;
  // One more each time a text was written or taken away: what counts them looks again.
  changes: number;
};
