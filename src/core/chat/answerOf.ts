import type { Answer } from './Answer.ts';

// The fields of a message that answers another, taken from `source` (a signal from the other side, or what takeReply
// gave): only those that are set, and a part or edit number only with the message they belong to.
export const answerOf = ({ replyTo, part, version }: Answer): Answer => (
  replyTo === undefined ? {} : { replyTo, ...(part ? { part } : {}), ...(version ? { version } : {}) }
);
