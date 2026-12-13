import type { Answer } from './Answer.ts';

// The fields of a message that answers another, taken from `source` (a signal from the other side, or what takeReply
// gave): only those that are set, and a part only with the message it is a part of.
export const answerOf = ({ replyTo, part }: Answer): Answer => (
  replyTo === undefined ? {} : { replyTo, ...(part ? { part } : {}) }
);
