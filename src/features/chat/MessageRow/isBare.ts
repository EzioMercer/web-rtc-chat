import { spokenOf } from '../../../core/chat/spokenOf.ts';
import { type Message, MessageKind, NoteType } from '../../../core/chat/types.ts';

// Round video messages stand on their own, without a bubble around them, until there is a text of what is said in them:
// it needs one.
export const isBare = (message: Message) => (
  message.kind === MessageKind.File && message.note?.type === NoteType.Video && !spokenOf(message)
);
