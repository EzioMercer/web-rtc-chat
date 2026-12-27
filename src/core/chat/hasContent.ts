import { FileError, type FileMessage, FileStatus, type Message, MessageAuthor, MessageKind } from './types.ts';

// Whether a message is a file that should have its content on this device: theirs once it came whole, ours from when
// it was chosen (also one still to be sent), or once its smaller copy is made. The app closed while that was being
// made: it has none, and never will.
export const hasContent = (message: Message): message is FileMessage => message.kind === MessageKind.File
  && message.making === undefined
  && (message.status === FileStatus.Done
    || (message.from === MessageAuthor.Me && message.error !== FileError.Interrupted));
