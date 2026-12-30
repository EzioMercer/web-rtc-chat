import type { SpeechRow } from './types.ts';

// What became of the words of messages that aren't saved (a temporary identity's, the manual connection's), by
// memoryFileKey: the texts themselves are only in the messages.
export const memorySpeech = new Map<string, SpeechRow>();
