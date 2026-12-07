import {
  type FileMessage,
  type LocationMessage,
  type Message,
  MessageKind,
  type TextMessage,
} from '../../core/chat/types.ts';

export type Linked = TextMessage | FileMessage | LocationMessage;

// Messages that can answer or be answered (a deleted one's marker, or a kind this version doesn't know, can't).
export const linkable = (message: Message | undefined): message is Linked => message?.kind === MessageKind.Text
  || message?.kind === MessageKind.File || message?.kind === MessageKind.Location;
