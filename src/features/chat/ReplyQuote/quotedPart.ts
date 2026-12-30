import { isTimePart } from '../../../core/chat/isTimePart.ts';
import { spokenOf } from '../../../core/chat/spokenOf.ts';
import type { FileMessage, Message, ReplyPart } from '../../../core/chat/types.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { saidIn } from '../../../core/speech/saidIn.ts';
import type { TimeRange } from '../../../core/speech/types.ts';

// What a quote shows of the part of a message a reply answers. Of a stretch of a sound: when it is (`sound`), and what
// this device has of the words said then, as they are now; a reply holds only the time.
export const quotedPart = (
  message: Message,
  part: ReplyPart | undefined,
): { words?: string; sound?: { file: FileMessage; range: TimeRange } } => {
  if (!part || !isTimePart(part)) {
    return { words: part?.text };
  }

  const speech = spokenOf(message);
  const said = speech && saidIn(speech, part);

  return {
    words: said ? speech.text.slice(said.at, said.at + said.length) : undefined,
    sound: message.kind === MessageKind.File ? { file: message, range: part } : undefined,
  };
};
