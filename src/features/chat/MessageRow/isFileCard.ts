import { type Message, MessageKind } from '../../../core/chat/types.ts';

// A file: a tap on it (its icon, name or picture) opens it, and a tap beside it, on the bubble, its menu, with a mouse
// too; a long press as well.
export const isFileCard = (message: Message) => message.kind === MessageKind.File && !message.note;
