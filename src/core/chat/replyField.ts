import type { Answer } from './Answer.ts';
import { answerOf } from './answerOf.ts';
import { toTheirId } from './toTheirId.ts';

// What a message we send says about the one it answers, in the other side's terms (nothing for a normal one), with the
// part of it answered: its words and place are the same on both sides.
export const replyField = (message: Answer): Answer => (
  message.replyTo === undefined ? {} : { ...answerOf(message), replyTo: toTheirId(message.replyTo) }
);
