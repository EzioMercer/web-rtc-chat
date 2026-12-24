import { nanoid } from '@reduxjs/toolkit';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { isMessageText } from '../../../core/chat/isMessageText.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { sendKept } from '../../../core/webrtc/sendKept.ts';
import { messageQueued, messagesSent } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';
import { ManualStatus } from '../../manual/types.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { replyField } from '../../../core/chat/replyField.ts';
import { takeReply } from './takeReply.ts';
import type { Forwarding } from '../../chat/Forwarding.ts';
import { forwardedField } from '../../../core/chat/forwardedField.ts';

// Adds `text` to the conversation and sends it over the direct connection. It stays "pending" until the other
// side confirms it; without a connection it goes out as soon as one opens (see sendPending). Returns whether it
// was taken. It answers the message chosen for a reply, if any (see takeReply), unless it comes from the Forward
// window (`forwarding`). In Notes nothing goes anywhere: it is there at once.
export const sendMessage = (key: string, text: string, forwarding?: Forwarding): AppThunk<boolean> => (
  dispatch,
  getState,
) => {
  const trimmed = text.trim();
  const id = nanoid();

  // The manual connection can't come back, so it only sends while connected. The other side takes only so much (the
  // text box stops there too).
  if (!isMessageText(trimmed)
    || (key === MANUAL_KEY && getState().manual.status !== ManualStatus.Connected)) {
    return false;
  }

  const answer = forwarding ? {} : dispatch(takeReply(key));
  const mark = forwardedField(forwarding ?? {});

  dispatch(messageQueued({ key, id, text: trimmed, ...answer, ...mark }));

  if (key === NOTES_KEY) {
    return true;
  }

  if (sendKept(key, { t: ControlType.Text, text: trimmed, id, ...replyField(answer), ...mark })) {
    dispatch(messagesSent({ key, ids: [id] }));
  } else if (key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }

  return true;
};
