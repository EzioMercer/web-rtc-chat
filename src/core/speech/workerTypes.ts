import type { SpeechOp } from './SpeechOp.ts';
import type { Chances, HeardWord } from './types.ts';

// `seconds`: how much speech is in it (not music, noise or silence).
export type Heard = { seconds: number; chances: Chances };

export type SpeechRequest =
  | { op: SpeechOp.Start; voice: Blob; language: Blob }
  | { op: SpeechOp.Load; name: string; model: Blob }
  | { op: SpeechOp.Has; name: string }
  | { op: SpeechOp.Hear; sound: Float32Array<ArrayBuffer>[] }
  | { op: SpeechOp.Take; sound: Float32Array<ArrayBuffer>[] }
  | { op: SpeechOp.Write; name: string; language: string; first: boolean }
  | { op: SpeechOp.Finish }
  | { op: SpeechOp.Stop };

export type SpeechAnswer = Heard | HeardWord[] | boolean | null;

// What the worker sends: an answer to request `id`, why there is none, or how much of this sound is written out (0 to
// 1), and the words heard since.
export type SpeechReply = { id: number }
  & ({ answer: SpeechAnswer } | { error: string } | { part: number; words: HeardWord[] });
