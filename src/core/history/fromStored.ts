import { FileError, FileStatus, type Message, MessageAuthor, MessageKind } from '../chat/types.ts';
import type { StoredMessage } from './types.ts';
import { now } from '../time/now.ts';

// A saved message, back in the chat. Files are opened from storage when they are shown (see loadFileBlob).
export const fromStored = (message: StoredMessage): Message => {
  // Our live location followed this device's position, which stopped with the app: it ends here, and they are told
  // when the connection opens, until it would have ended anyway (see stopLiveLocation, sendPending).
  if (message.kind === MessageKind.Location && message.from === MessageAuthor.Me
    && message.liveUntil !== undefined && message.liveUntil > now()) {
    return { ...message, liveUntil: now(), updatedAt: now(), stopUntil: message.liveUntil };
  }

  if (message.kind !== MessageKind.File) {
    return message;
  }

  // The chosen file went with the page while its smaller copy was being made: there is nothing to send any more. They
  // take away what they show of it, if it was offered.
  if (message.making !== undefined && message.from === MessageAuthor.Me) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { making, queued, ...rest } = message;
    const offered = message.tried || message.status === FileStatus.Transferring;

    return {
      ...rest,
      url: null,
      transferred: 0,
      status: FileStatus.Failed,
      error: FileError.Interrupted,
      ...(offered ? { withdraw: true } : {}),
    };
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
    ...(message.status === FileStatus.Transferring ? { ...broken, queued: undefined, making: undefined } : {}),
  };
};
