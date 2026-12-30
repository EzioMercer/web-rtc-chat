import { spokenOf } from './spokenOf.ts';
import { textOf } from './textOf.ts';
import type { Message } from './types.ts';

// The words to copy of a message: what is written in it, else what is said in it, if that is written out here.
export const wordsOf = (message: Message): string | undefined => textOf(message) ?? spokenOf(message)?.text;
