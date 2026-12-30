import type { Speech } from '../speech/types.ts';
import { type Message, MessageKind } from './types.ts';

// What is said in a message's sound, if it is written out on this device.
export const spokenOf = (message: Message): Speech | undefined => (
  message.kind === MessageKind.File ? message.speech : undefined
);
