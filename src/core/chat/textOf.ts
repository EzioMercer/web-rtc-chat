import { type Message, MessageKind } from './types.ts';

// The words a message carries, which Copy text copies: a text's, or a file's caption.
export const textOf = (message: Message): string | undefined => {
  switch (message.kind) {
    case MessageKind.Text:
      return message.text;
    case MessageKind.File:
      return message.caption;
    default:
      return undefined;
  }
};
