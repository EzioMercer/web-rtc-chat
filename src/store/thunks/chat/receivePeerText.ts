import { RESEND_MS } from '../../../core/webrtc/config.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { peerTextReceived } from '../../chat/chatSlice.ts';
import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import type { AppThunk } from '../../store.ts';
import { findMessage } from './findMessage.ts';
import { noteUnread } from './noteUnread.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { type ControlMessage, ControlType } from '../../../core/webrtc/types.ts';
import { now } from '../../../core/time/now.ts';

type TextSignal = Extract<ControlMessage, { t: ControlType.Text }>;

// `waited`: how long it waited on their side before being sent. It is shown where it was written, among ours.
// `replyTo`: the message it answers, in our terms (see parseReplyTo); if we don't have it, it comes as a normal one.
// Both it and the one it answers may be saved but not loaded: they are read first.
export const receivePeerText = (key: string, { id, text, waited, replyTo }: TextSignal): AppThunk<Promise<void>> =>
  async (dispatch) => {
    const ours = peerMessageId(id);

    if (!ours) {
      return;
    }

    // Confirm it arrived, even if it's a copy: the first confirmation may have been lost.
    sendControl(key, { t: ControlType.Ack, id });
    await dispatch(loadMessages(key, [ours, replyTo]));

    // A message sent again (see sendPending) shows once, also after a reload: the chat is saved with their ids. One we
    // deleted left a marker for as long as copies can come (see DeletedMessage).
    if (dispatch(findMessage(key, ours))) {
      return;
    }

    // They stop sending it again after RESEND_MS: a longer wait is not believed, and it counts as written now.
    const delay = waited !== undefined && waited <= RESEND_MS ? waited : 0;

    dispatch(peerTextReceived({ key, id: ours, text, at: now() - delay, replyTo }));
    dispatch(noteUnread(key, ours));
  };
