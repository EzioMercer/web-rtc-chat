import { type Message, MessageKind } from './types.ts';

// How many times a message was edited (see Edits): 0 for one never edited, and for kinds that can't be.
export const editedOf = (message: Message): number => (
  message.kind === MessageKind.Text || message.kind === MessageKind.File ? message.edited ?? 0 : 0
);
