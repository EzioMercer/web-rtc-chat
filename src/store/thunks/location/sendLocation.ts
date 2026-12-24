import { nanoid } from '@reduxjs/toolkit';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { sendKept } from '../../../core/webrtc/sendKept.ts';
import { locationAdded, messagesSent } from '../../chat/chatSlice.ts';
import { type GeoPoint, type LocationMessage, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { ManualStatus } from '../../manual/types.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';
import { takeReply } from '../chat/takeReply.ts';
import { locationSignal } from '../../../core/chat/locationSignal.ts';
import { stamp } from '../../../core/time/stamp.ts';
import { forwardedField } from '../../../core/chat/forwardedField.ts';
import type { Forwarding } from '../../chat/Forwarding.ts';

// How a location goes: live for `liveFor` ms (`open`: until it is stopped, `liveFor` then being only until the next
// send), or once; and whether it comes from the Forward window.
type Options = {
  liveFor?: number;
  open?: boolean;
  forwarding?: Forwarding;
};

// Adds our location to the conversation and sends it, like a text (see sendMessage): once, or live. It answers the
// message chosen for a reply, if any (see takeReply), unless it is forwarded. In Notes it is only added. Returns its
// id, or null if it can't be sent.
export const sendLocation = (
  key: string,
  point: GeoPoint,
  { liveFor, open = false, forwarding }: Options = {},
): AppThunk<string | null> => (
  dispatch,
  getState,
) => {
  if (key === MANUAL_KEY && getState().manual.status !== ManualStatus.Connected) {
    return null;
  }

  const { at: time, unsure } = stamp();
  const answer = forwarding ? {} : dispatch(takeReply(key));
  const message: LocationMessage = {
    kind: MessageKind.Location,
    id: nanoid(),
    from: MessageAuthor.Me,
    ...point,
    at: time,
    ...(unsure ? { unsure } : {}),
    ...(liveFor === undefined ? {} : { liveUntil: time + liveFor, updatedAt: time }),
    ...(open ? { open: true } : {}),
    ...(key === NOTES_KEY ? {} : { pending: true }),
    ...answer,
    ...forwardedField(forwarding ?? {}),
  };

  dispatch(locationAdded({ key, message }));

  if (key === NOTES_KEY) {
    return message.id;
  }

  if (sendKept(key, locationSignal(message))) {
    dispatch(messagesSent({ key, ids: [message.id] }));
  } else if (key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }

  return message.id;
};
