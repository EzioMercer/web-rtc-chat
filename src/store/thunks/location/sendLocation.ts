import { nanoid } from '@reduxjs/toolkit';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { locationAdded, messagesSent } from '../../chat/chatSlice.ts';
import { type GeoPoint, type LocationMessage, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { ManualStatus } from '../../manual/types.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';
import { takeReply } from '../chat/takeReply.ts';
import { locationSignal } from './locationSignal.ts';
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
// message chosen for a reply, if any (see takeReply), unless it is forwarded. Returns its id, or null if it can't be
// sent.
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
  const replyTo = forwarding ? undefined : dispatch(takeReply(key));
  const message: LocationMessage = {
    kind: MessageKind.Location,
    id: nanoid(),
    from: MessageAuthor.Me,
    ...point,
    at: time,
    ...(unsure ? { unsure } : {}),
    ...(liveFor === undefined ? {} : { liveUntil: time + liveFor, updatedAt: time }),
    ...(open ? { open: true } : {}),
    pending: true,
    ...(replyTo === undefined ? {} : { replyTo }),
    ...forwardedField(forwarding ?? {}),
  };

  dispatch(locationAdded({ key, message }));

  if (sendControl(key, locationSignal(message))) {
    dispatch(messagesSent({ key, ids: [message.id] }));
  } else if (key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }

  return message.id;
};
