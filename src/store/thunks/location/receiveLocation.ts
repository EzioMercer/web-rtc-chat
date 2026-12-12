import { LIVE_MAX_MS } from '../../../core/location/config.ts';
import { RESEND_MS } from '../../../core/webrtc/config.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType, type LocationSignal } from '../../../core/webrtc/types.ts';
import { peerLocationReceived } from '../../chat/chatSlice.ts';
import { messageIndex } from '../../../core/chat/messageIndex.ts';
import { MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import type { AppThunk } from '../../store.ts';
import { noteUnread } from '../chat/noteUnread.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { signalTime } from './signalTime.ts';
import { now } from '../../../core/time/now.ts';

// Their location: a one-time one, or the start of a live one (its moves and stop come apart: see receiveLocationMove,
// receiveLocationStop). A copy of one we have (our confirmation was lost) is only confirmed again. A live one that
// already ended when it first arrives (it waited on their side) is shown as ended.
export const receiveLocation = (key: string, signal: LocationSignal): AppThunk<Promise<void>> => async (
  dispatch,
  getState,
) => {
  const ours = peerMessageId(signal.id);

  if (!ours) {
    return;
  }

  // Confirm it arrived, even if it's a copy: the first confirmation may have been lost.
  sendControl(key, { t: ControlType.Ack, id: signal.id });
  // It, or the message it answers, may be saved but not loaded.
  await dispatch(loadMessages(key, [ours, signal.replyTo]));

  const list = getState().chat.conversations[key];

  if (messageIndex(list, ours) >= 0) {
    return;
  }

  const time = now();
  const live = signal.live === undefined
    ? undefined
    : { liveUntil: time + signalTime(signal.live, LIVE_MAX_MS), updatedAt: time };
  // Longest wait we believe, as for texts (see receivePeerText).
  const at = time - signalTime(signal.waited, RESEND_MS);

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
      ...(signal.replyTo === undefined ? {} : { replyTo: signal.replyTo }),
    },
  }));
  dispatch(noteUnread(key, ours));
};
