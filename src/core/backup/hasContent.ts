import { type FileMessage, FileStatus, MessageAuthor, type Message, MessageKind } from '../chat/types.ts';

// Whether a message is a file that should have its content on this device: theirs once it came whole, ours from when
// it was chosen (also one still to be sent).
export const hasContent = (message: Message): message is FileMessage => message.kind === MessageKind.File
  && (message.status === FileStatus.Done || message.from === MessageAuthor.Me);
