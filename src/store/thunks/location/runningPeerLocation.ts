import { chatOf } from '../../../core/chat/chatOf.ts';
import { messageIndex } from '../../../core/chat/messageIndex.ts';
import { type LocationMessage, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import type { AppThunk } from '../../store.ts';
import { now } from '../../../core/time/now.ts';

// Their live location `ours` (our id for it) in chat `key`, if it is there and still running. A move or a stop
// changes nothing else: not a text, a file, a one-time location, one that ended (it can't be started again), or a
// marker of one we deleted.
export const runningPeerLocation = (key: string, ours: string): AppThunk<LocationMessage | undefined> => (
  _dispatch,
  getState,
) => {
  const list = chatOf(getState().chat, key).messages;
  const message = list?.[messageIndex(list, ours)];

  return message?.kind === MessageKind.Location && message.from === MessageAuthor.Peer
    && (message.liveUntil ?? 0) > now()
    ? message
    : undefined;
};
