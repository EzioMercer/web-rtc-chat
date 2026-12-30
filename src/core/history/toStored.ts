import { type Message, MessageKind } from '../chat/types.ts';
import type { StoredMessage } from './types.ts';

// What is saved of a message: whether the open connection took it, and a file's object URL, transfer progress and how
// far its smaller copy is, only mean something in this tab; what is said in it is saved with its content (see
// core/speech).
export const toStored = (message: Message): StoredMessage => {
  if (message.kind === MessageKind.Text || message.kind === MessageKind.Location) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { sent, ...rest } = message;

    return rest;
  }

  if (message.kind !== MessageKind.File) {
    return message;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { url, transferred, packed, speech, making, ...rest } = message;

  return making === undefined ? rest : { ...rest, making: 0 };
};
