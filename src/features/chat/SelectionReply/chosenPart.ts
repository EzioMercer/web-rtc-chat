import { fitsPart } from '../../../core/chat/fitsPart.ts';
import { spokenOf } from '../../../core/chat/spokenOf.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import type { Message, ReplyPart } from '../../../core/chat/types.ts';
import type { Span } from '../../../core/search/types.ts';
import { timeOf } from '../../../core/speech/timeOf.ts';
import { trimPart } from './trimPart.ts';

// What a reply to these selected characters of a message answers: `part` of it, or all of it when all is selected
// (undefined); null: nothing. Of what is said in a sound, the time those words are said: a reply never holds them (see
// ReplyPart).
export const chosenPart = (message: Message, { at, length }: Span): { part?: ReplyPart } | null => {
  const speech = spokenOf(message);
  const text = textOf(message) ?? speech?.text;
  const words = text === undefined ? null : trimPart(text, at, at + length);

  if (!words || text === undefined) {
    return null;
  }

  const part = speech && textOf(message) === undefined
    ? words.text.length < text.length ? timeOf(speech, { at: words.at, length: words.text.length }) : null
    : words;

  return part && fitsPart(message, part) ? { part } : {};
};
