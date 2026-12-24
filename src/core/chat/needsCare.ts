import type { StoredMessage } from '../history/types.ts';
import { stillToSend } from './stillToSend.ts';
import { MessageKind } from './types.ts';

// Whether a message still needs something done, so it is on its chat's waiting list (see ChatState): anything of it
// that the other side hasn't confirmed (see stillToSend), a live location still running, a marker until it goes, and
// one whose time is still to be known (see settledTimes). Everything else needs nothing, ever.
export const needsCare = (message: StoredMessage, now: number): boolean => Boolean(message.unsure)
  || message.kind === MessageKind.Deleted
  || (message.kind === MessageKind.Location && (message.liveUntil ?? 0) > now)
  || stillToSend(message).length > 0;
