import { FileError, FileStatus, type Message, MessageAuthor, MessageKind } from './types.ts';

// Ours whose content isn't on this device: forwarded, it could only fail.
const MISSING = new Set([FileError.LeftOut, FileError.MissingInBackup, FileError.MissingOnDevice, FileError.NotOpened]);

// What can be forwarded to another chat: a text (not the app's own notes), a location (a live one goes as its last
// place), and a file whose content is on this device (theirs once it came whole, ours from when it was chosen).
export const canForward = (message: Message): boolean => {
  switch (message.kind) {
    case MessageKind.Text:
      return message.from !== MessageAuthor.System;
    case MessageKind.Location:
      return true;
    case MessageKind.File:
      return message.from === MessageAuthor.Me
        ? message.error === undefined || !MISSING.has(message.error)
        : message.status === FileStatus.Done;
    default:
      return false;
  }
};
