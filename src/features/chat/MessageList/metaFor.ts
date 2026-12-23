import type { ComponentProps } from 'react';
import { FileStatus, type Message, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import type { MessageMeta } from '../../../ui/MessageMeta/MessageMeta.tsx';

type Meta = ComponentProps<typeof MessageMeta>;

// When a text or file was last edited, if it was (see Edits).
const editedAtOf = (message: Message) => (
  (message.kind === MessageKind.Text || message.kind === MessageKind.File) && message.editedAt !== undefined
    ? { editedAt: message.editedAt }
    : {}
);

// A message's time, when it was edited, and, for ours, where it is. A file of ours: waiting (or going again), on its
// way while it travels, delivered once they confirmed it all; a failed one says why in its own text. `seen`: ours,
// and they have seen it (see seenUpTo), shown once it is delivered.
export const metaFor = (message: Message, seen: boolean): Meta => {
  const times = { at: message.at, ...editedAtOf(message) };

  if (message.from !== MessageAuthor.Me) {
    return times;
  }

  switch (message.kind) {
    case MessageKind.Text:
    case MessageKind.Location: {
      const { pending, sent, tried } = message;

      return { ...times, mark: { pending, sent, tried, seen } };
    }
    case MessageKind.File:
      switch (message.status) {
        case FileStatus.Done:
          return { ...times, mark: { seen } };
        case FileStatus.Transferring:
          return { ...times, mark: { pending: true, sent: true } };
        case FileStatus.Waiting:
          return { ...times, mark: { pending: true, tried: message.tried } };
        default:
          return times;
      }
    default:
      return times;
  }
};
