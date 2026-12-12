import type { StoredMessage } from '../history/types.ts';
import { FileStatus, MessageAuthor, MessageKind } from './types.ts';

// Whether a message still needs something done, so it is on its chat's waiting list (see ChatState): ours not
// confirmed yet (sent again, or given up after RESEND_MS), a file of ours still to go, a live location still running
// or with its stop to send, a marker until it goes, and one whose time is still to be known (see settledTimes).
// Everything else needs nothing, ever.
export const needsCare = (message: StoredMessage, now: number): boolean => {
  const ours = message.from === MessageAuthor.Me;

  if ('unsure' in message && message.unsure) {
    return true;
  }

  switch (message.kind) {
    case MessageKind.Deleted:
      return true;
    case MessageKind.Text:
      return ours && Boolean(message.pending && !message.unsent);
    case MessageKind.Location:
      return (message.liveUntil ?? 0) > now
        || (ours && (Boolean(message.pending && !message.unsent) || message.stopUntil !== undefined));
    case MessageKind.File:
      return ours && (message.status === FileStatus.Waiting || message.status === FileStatus.Transferring);
    default:
      return false;
  }
};
