import { type Message, MessageAuthor, MessageKind, NoteType } from '../../../core/chat/types.ts';

export enum MetaPlace {
  // In the bubble's corner, next to the last line of words when there's room (a hidden copy keeps the room free).
  Corner,
  // On a line of its own.
  Line,
}

// Where a message's time and mark go: in the corner of a text, a file's caption, a voice message or what is said in a
// round video; on a line of its own under a file or a round video without that; a location draws its own (null). The
// app's own notes have none.
export const metaPlace = (message: Message): MetaPlace | null => {
  if (message.from === MessageAuthor.System) {
    return null;
  }

  const file = message.kind === MessageKind.File ? message : null;

  if (
    message.kind === MessageKind.Text
    || file?.caption !== undefined
    || file?.note?.type === NoteType.Voice
    || (file?.note && file.speech)
  ) {
    return MetaPlace.Corner;
  }

  return file ? MetaPlace.Line : null;
};
