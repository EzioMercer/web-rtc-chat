import { type DeletedMessage, FileStatus, type Message, MessageAuthor, MessageKind } from '../../core/chat/types.ts';
import { placeOf } from './placeOf.ts';

// Ours, offered to them at least once and not known to have arrived: they may show it (see FileOfferSignal).
const mayShow = (message: Message) => message.kind === MessageKind.File
  && (message.status === FileStatus.Transferring || Boolean(message.withdraw)
    || (message.status === FileStatus.Waiting && Boolean(message.tried)));

// Ours, live, still running on their side as far as we know; null once it ended there (or never started).
const runsUntil = (message: Message, time: number) => {
  if (message.kind !== MessageKind.Location || (message.pending && !message.tried)) {
    return null;
  }

  const until = message.stopUntil ?? message.liveUntil ?? 0;

  return until > time ? until : null;
};

// What stays of message `message` when its whole chat is deleted here at `time`, or it alone if it is ours: a marker
// for what they must still hear of it (see DeletedMessage), sent until they confirm it. Null when there is nothing: of
// theirs, there is only a delete for everyone asked before. `everyone`: it is deleted on their device too.
export const markerLeft = (message: Message, time: number, everyone = false): DeletedMessage | null => {
  // Deleted before, and still to be heard of.
  if (message.kind === MessageKind.Deleted) {
    return message.from === MessageAuthor.Me || message.tell ? message : null;
  }

  if (message.from !== MessageAuthor.Me) {
    return null;
  }

  const { id, from, at, unsure } = message;
  const marker = { kind: MessageKind.Deleted as const, id, from, at, ...(unsure ? { unsure } : {}) };

  // It takes a live location or a half-sent file along.
  if (everyone) {
    return { ...marker, tell: true };
  }

  if (mayShow(message)) {
    return { ...marker, withdraw: true };
  }

  const until = runsUntil(message, time);

  return message.kind === MessageKind.Location && until !== null
    ? { ...marker, until, stop: placeOf(message) }
    : null;
};
