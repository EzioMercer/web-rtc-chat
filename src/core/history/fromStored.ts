import { FileError, FileStatus, type Message, MessageAuthor, MessageKind } from '../../store/chat/types.ts';
import type { StoredMessage } from './types.ts';

// A saved message, back in the chat. Files are opened from storage when they are shown (see loadFileBlob).
export const fromStored = (message: StoredMessage): Message => {
  // Our live location followed this device's position, which stopped with the app: it ends here, and they are told
  // when the connection opens, until it would have ended anyway (see stopLiveLocation, sendPending).
  if (message.kind === MessageKind.Location && message.from === MessageAuthor.Me
    && message.liveUntil !== undefined && message.liveUntil > Date.now()) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { sent, ...rest } = message;

    return { ...rest, liveUntil: Date.now(), updatedAt: Date.now(), stopUntil: message.liveUntil };
  }

  // What the connection took then is waiting again: that connection is gone.
  if (message.kind === MessageKind.Text || message.kind === MessageKind.Location) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { sent, ...rest } = message;

    return rest;
  }

  if (message.kind !== MessageKind.File) {
    return message as Message;
  }

  const done = message.status === FileStatus.Done;
  // Ours goes again from the start when the connection opens; theirs comes again if they send it again.
  const broken = message.from === MessageAuthor.Me
    ? { status: FileStatus.Waiting, tried: true }
    : { status: FileStatus.Failed, error: FileError.Interrupted };

  return {
    ...message,
    url: null,
    transferred: done ? message.size : 0,
    ...(message.status === FileStatus.Transferring ? broken : {}),
  };
};
