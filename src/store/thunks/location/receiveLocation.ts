import { LIVE_MAX_MS } from '../../../core/location/config.ts';
import { RESEND_MS } from '../../../core/webrtc/config.ts';
import { validPoint } from '../../../core/location/validPoint.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType, type LocationSignal } from '../../../core/webrtc/types.ts';
import { peerLocationReceived } from '../../chat/chatSlice.ts';
import { messageIndex } from '../../chat/messageIndex.ts';
import { MessageAuthor, MessageKind } from '../../chat/types.ts';
import { parseReplyTo } from '../../chat/parseReplyTo.ts';
import { peerMessageId } from '../../chat/peerMessageId.ts';
import type { AppThunk } from '../../store.ts';
import { noteUnread } from '../chat/noteUnread.ts';
import { signalTime } from './signalTime.ts';

// Their location: a one-time one, or the start of a live one (its moves and stop come apart: see receiveLocationMove,
// receiveLocationStop). A copy of one we have (our confirmation was lost) is only confirmed again. A live one that
// already ended when it first arrives (it waited on their side) is shown as ended.
export const receiveLocation = (key: string, signal: Partial<LocationSignal>): AppThunk => (dispatch, getState) => {
  const ours = peerMessageId(signal.id);

  if (!ours || typeof signal.id !== 'string' || !validPoint(signal)) {
    return;
  }

  // Confirm it arrived, even if it's a copy: the first confirmation may have been lost.
  sendControl(key, { t: ControlType.Ack, id: signal.id });

  const list = getState().chat.conversations[key];

  if (messageIndex(list, ours) >= 0) {
    return;
  }

  const now = Date.now();
  const live = signal.live === undefined
    ? undefined
    : { liveUntil: now + signalTime(signal.live, LIVE_MAX_MS), updatedAt: now };
  // Longest wait we believe, as for texts (see receivePeerText).
  const at = now - signalTime(signal.waited, RESEND_MS);
  const replyTo = parseReplyTo(signal.replyTo);

  dispatch(peerLocationReceived({
    key,
    message: {
      kind: MessageKind.Location,
      id: ours,
      from: MessageAuthor.Peer,
      lat: signal.lat,
      lng: signal.lng,
      accuracy: signal.accuracy,
      at,
      ...live,
      ...(live && signal.open === true ? { open: true } : {}),
      ...(replyTo === undefined ? {} : { replyTo }),
    },
  }));
  dispatch(noteUnread(key, ours));
};
