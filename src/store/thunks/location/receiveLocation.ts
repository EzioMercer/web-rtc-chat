import { LIVE_MAX_MS } from '../../../core/location/config.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType, type LocationSignal } from '../../../core/webrtc/types.ts';
import { answerOf } from '../../chat/answerOf.ts';
import { peerLocationReceived } from '../../chat/chatSlice.ts';
import { messageIndex } from '../../../core/chat/messageIndex.ts';
import { MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import type { AppThunk } from '../../store.ts';
import { noteUnread } from '../chat/noteUnread.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { signalTime } from './signalTime.ts';
import { stamp } from '../../../core/time/stamp.ts';
import { forwardedField } from '../../../core/chat/forwardedField.ts';

// Their location: a one-time one, or the start of a live one (its moves and stop come apart: see receiveLocationMove,
// receiveLocationStop), at the end of the chat like a text. A copy of one we have (our confirmation was lost) is only
// confirmed again. A live one that already ended when it first arrives (it waited on their side) is shown as ended.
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

  const { at, unsure } = stamp();
  const live = signal.live === undefined
    ? undefined
    : { liveUntil: at + signalTime(signal.live, LIVE_MAX_MS), updatedAt: at };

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
      ...(unsure ? { unsure } : {}),
      ...live,
      ...(live && signal.open === true ? { open: true } : {}),
      ...answerOf(signal),
      ...forwardedField(signal),
    },
  }));
  dispatch(noteUnread(key, ours));
};
