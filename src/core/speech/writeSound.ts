import { baseLanguage } from './baseLanguage.ts';
import { LEAST_SPEECH, SPEECH_RATE } from './config.ts';
import type { SpeechWorker } from './createSpeechWorker.ts';
import { guessLanguage } from './guessLanguage.ts';
import { modelFor } from './modelFor.ts';
import { readSound } from './readSound.ts';
import { speechModels } from './speechModels.ts';
import { SpeechState } from './SpeechState.ts';
import { toSpeech } from './toSpeech.ts';
import type { Speech, SpeechModel } from './types.ts';

type Options = {
  // The language, when the user chose it; else it is heard, among those `usual` in this chat first.
  language?: string;
  usual: string[];
  models: SpeechModel[];
  // The names of those on this device.
  have: ReadonlySet<string>;
  onPart?: (part: number) => void;
  isOver: () => boolean;
};

// `seconds`: how long the sound is.
type Written = { state: SpeechState.Written; speech: Speech; seconds: number }
  | { state: SpeechState.Missing; language: string; seconds: number };

// Writes out what is said in a sound, with a worker of its own. In a language that isn't on this device it only says
// which it is. Null: stopped before its end.
export const writeSound = async (
  worker: SpeechWorker,
  file: Blob,
  { language: chosen, usual, models, have, onPart, isOver }: Options,
): Promise<Written | null> => {
  const channels = await readSound(file);
  const seconds = (channels[0]?.length ?? 0) / SPEECH_RATE;
  const heard = await worker.hear(channels);

  if (heard.seconds < LEAST_SPEECH) {
    return { state: SpeechState.Written, speech: toSpeech(chosen ?? '', []), seconds };
  }

  const language = baseLanguage(chosen ?? guessLanguage(heard.chances, usual) ?? usual[0]);
  const model = modelFor(language, models, have, usual);

  if (!model || !have.has(model.name)) {
    return { state: SpeechState.Missing, language, seconds };
  }

  if (!await worker.has(model.name)) {
    await worker.load(model.name, await speechModels.read(model.name));
  }

  const words = isOver() ? null : await worker.write(model.name, language, onPart);

  return words && { state: SpeechState.Written, speech: toSpeech(language, words), seconds };
};
