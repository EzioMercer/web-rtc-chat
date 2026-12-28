import { FileError, type FileMessage, FileStatus, type Message, MessageAuthor, MessageKind } from './types.ts';

// The app was closed while a smaller copy of ours was being made, or it couldn't be made: it has none, and never will.
const NEVER_MADE = new Set<FileError | undefined>([FileError.Interrupted, FileError.NotSmaller]);

// Whether a message is a file that should have its content on this device: theirs once it came whole, ours from when
// it was chosen (also one still to be sent), or once its smaller copy is made.
export const hasContent = (message: Message): message is FileMessage => message.kind === MessageKind.File
  && message.making === undefined
  && (message.status === FileStatus.Done
    || (message.from === MessageAuthor.Me && !NEVER_MADE.has(message.error)));
