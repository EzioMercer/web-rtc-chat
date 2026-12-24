import { chatOf } from '../../../core/chat/chatOf.ts';
import { sendKept } from '../../../core/webrtc/sendKept.ts';
import type { AppThunk } from '../../store.ts';
import { messagesExpired, messagesSent } from '../../chat/chatSlice.ts';
import { stillToSend } from '../../../core/chat/stillToSend.ts';
import { waitingMessages } from '../../chat/waitingMessages.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { uploadFile } from './uploadFile.ts';
import { now } from '../../../core/time/now.ts';
import { sendPinChange } from '../pin/sendPinChange.ts';
import { sendSeen } from '../seen/sendSeen.ts';

// The connection (re)opened: send everything the other side hasn't confirmed, in order, however long ago it was done:
// what each message still has to bring them (see stillToSend), in its latest state, then the changes of the shared
// pins (see Pins), and which of theirs we have seen (see Chat.telling). If something already arrived (only the
// confirmation was lost), the other side ignores the copy. Only the waiting list is looked at (see Chat.waiting).
export const sendPending = (key: string): AppThunk => (dispatch, getState) => {
  dispatch(messagesExpired(now()));

  const sent: string[] = [];

  waitingMessages(chatOf(getState().chat, key)).flatMap(stillToSend).forEach((signal) => {
    if (signal.t === ControlType.FileOffer) {
      // Its offer, and then its bytes.
      void dispatch(uploadFile(key, signal.id));
    } else if (sendKept(key, signal) && (signal.t === ControlType.Text || signal.t === ControlType.Location)) {
      sent.push(signal.id);
    }
  });

  if (sent.length) {
    dispatch(messagesSent({ key, ids: sent }));
  }

  const { pins, telling } = chatOf(getState().chat, key);

  pins.sending?.forEach(change => sendPinChange(key, change));
  sendSeen(key, telling);
};
