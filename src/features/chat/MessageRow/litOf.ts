import { fitsPart } from '../../../core/chat/fitsPart.ts';
import { isTimePart } from '../../../core/chat/isTimePart.ts';
import { spokenOf } from '../../../core/chat/spokenOf.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import { litIn } from '../../../core/search/litIn.ts';
import { saidIn } from '../../../core/speech/saidIn.ts';
import { timeOf } from '../../../core/speech/timeOf.ts';
import type { Goal, Lit, ShownMessage } from './types.ts';

// Which words of a message gone to stand out, and which part of its sound (see Lit); undefined: none of them are there
// (any more, or what was found is a file's name), so all of it does.
export const litOf = (message: ShownMessage, gone: Goal | null): Lit | undefined => {
  if (!gone) {
    return undefined;
  }

  const { part, words = '', stays = false } = gone;
  const text = textOf(message);
  const speech = spokenOf(message);

  if (part && isTimePart(part)) {
    const said = speech && saidIn(speech, part);

    return fitsPart(message, part) ? { spans: said ? [said] : [], range: part, stays } : undefined;
  }

  if (part) {
    return part.at !== undefined && fitsPart(message, part)
      ? { spans: [{ at: part.at, length: part.text.length }], stays }
      : undefined;
  }

  const written = text === undefined ? [] : litIn(text, words).spans;

  if (written.length) {
    return { spans: written, stays };
  }

  const said = speech ? litIn(speech.text, words).spans : [];
  const range = speech && said.length ? timeOf(speech, said[0]) : null;

  return range ? { spans: said, range, stays } : undefined;
};
