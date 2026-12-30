import { unpackSpeech } from '../speech/unpackSpeech.ts';
import { wordsIn } from './wordsIn.ts';

// The words said in a sound, by its text as saved (see packSpeech), as SQLite keeps them (see savedWords).
export const saidWords = (data: string): string => (
  wordsIn(unpackSpeech(data)?.text ?? '').map(({ word }) => word).join(' ')
);
