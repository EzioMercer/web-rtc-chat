import { SpeechState } from '../speech/SpeechState.ts';
import type { SpeechRow } from '../speech/types.ts';
import { unpackSpeech } from '../speech/unpackSpeech.ts';

// Whether what is saved of a content's words belongs in a backup: a text, or that the user took it away. That one
// couldn't be written out is found out again where it is restored: other languages may be there.
export const isKeptSpeech = ({ state, language, data }: Partial<SpeechRow>): boolean => (
  state === SpeechState.Removed || (state === SpeechState.Written && typeof data === 'string'
    && unpackSpeech(data)?.language === language)
);
