import { type Message, MessageKind, NoteType } from '../../../core/chat/types.ts';

// Round video messages stand on their own, without a bubble around them.
export const isRoundVideo = (message: Message) => (
  message.kind === MessageKind.File && message.note?.type === NoteType.Video
);
