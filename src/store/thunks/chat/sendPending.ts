import { sendKept } from '../../../core/webrtc/sendKept.ts';
import type { AppThunk } from '../../store.ts';
import { messagesExpired, messagesSent } from '../../chat/chatSlice.ts';
import { FileStatus, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { waitingMessages } from '../../chat/waitingMessages.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { locationSignal } from '../location/locationSignal.ts';
import { replyField } from '../../chat/replyField.ts';
import { uploadFile } from './uploadFile.ts';
import { now } from '../../../core/time/now.ts';
import { forwardedField } from '../../../core/chat/forwardedField.ts';
import { sendPinChange } from '../pin/sendPinChange.ts';
import { sendSeen } from '../seen/sendSeen.ts';
import { sendReaction } from '../reaction/sendReaction.ts';

// The connection (re)opened: send every message, location and file the other side hasn't confirmed, in order, however
// long ago it was written. If one already arrived (only the confirmation was lost), the other side ignores the copy.
// A location goes in its latest state; the stop of a live location goes too, also one we deleted, and so does each
// Delete for everyone and each edit they haven't confirmed. Only the waiting list is looked at (see ChatState.waiting).
// Our reactions they haven't confirmed go after the message they are on (see Reactions). Then the changes of the
// shared pins they haven't confirmed (see Pins), and which of theirs we have seen (see ChatState.telling).
export const sendPending = (key: string): AppThunk => (dispatch, getState) => {
  dispatch(messagesExpired(now()));

  const sent: string[] = [];

  waitingMessages(getState().chat, key).forEach((message) => {
    if (message.kind === MessageKind.Text && message.pending
      && sendKept(key, {
        t: ControlType.Text,
        text: message.text,
        id: message.id,
        ...(message.edited ? { edited: message.edited } : {}),
        ...replyField(message),
        ...forwardedField(message),
      })) {
      sent.push(message.id);
    }

    // Edits after the message itself: they may not have it yet, and skip those made already.
    if ((message.kind === MessageKind.Text || message.kind === MessageKind.File) && message.from === MessageAuthor.Me) {
      message.edits?.forEach(({ v, changes }) => sendKept(key, { t: ControlType.Edit, id: message.id, v, changes }));
    }

    if (message.kind === MessageKind.Location && message.from === MessageAuthor.Me) {
      if (message.pending && sendKept(key, locationSignal(message))) {
        sent.push(message.id);
      }

      if (message.stopUntil !== undefined) {
        const { id, lat, lng, accuracy } = message;

        sendKept(key, { t: ControlType.LocationStop, id, lat, lng, accuracy });
      }
    }

    if (message.kind === MessageKind.Deleted && message.stop) {
      sendKept(key, { t: ControlType.LocationStop, id: message.id, ...message.stop });
    }

    if (message.kind === MessageKind.Deleted && message.tell) {
      sendKept(key, { t: ControlType.Delete, id: message.id });
    }

    if (message.kind === MessageKind.File && message.from === MessageAuthor.Me
      && message.status === FileStatus.Waiting) {
      void dispatch(uploadFile(key, message.id));
    }

    if (message.kind !== MessageKind.Deleted && message.reactions?.telling) {
      sendReaction(key, message.id, message.reactions.mine ?? '');
    }
  });

  if (sent.length) {
    dispatch(messagesSent({ key, ids: sent }));
  }

  getState().chat.pins[key]?.sending?.forEach(change => sendPinChange(key, change));
  sendSeen(key, getState().chat.telling[key] ?? []);
};
