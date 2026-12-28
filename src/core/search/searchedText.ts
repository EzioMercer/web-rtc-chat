import { type Message, MessageAuthor, MessageKind } from '../chat/types.ts';
import type { StoredMessage } from '../history/types.ts';

// What of a message can be found: its text, or a file's name and caption. Not what the app says itself, nor the names
// it gives voice and video messages.
export const searchedText = (message: Message | StoredMessage): string => {
  if (message.from === MessageAuthor.System) {
    return '';
  }

  switch (message.kind) {
    case MessageKind.Text:
      return message.text;
    case MessageKind.File:
      return [message.note ? undefined : message.name, message.caption].filter(Boolean).join('\n');
    default:
      return '';
  }
};
