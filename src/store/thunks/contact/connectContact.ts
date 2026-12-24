import { nanoid } from '@reduxjs/toolkit';
import { isPolite } from '../../../core/signaling/isPolite.ts';
import { sendSignal } from '../../../core/signaling/sendSignal.ts';
import { RELAYS } from '../../../core/nostr/config.ts';
import { bindChannel } from '../session/bindChannel.ts';
import { closeSession } from '../../../core/webrtc/closeSession.ts';
import { CONTROL_LABEL, PATH_TIMEOUT_MS, PREPARE_TIMEOUT_MS } from '../../../core/webrtc/config.ts';
import { createSession } from '../session/createSession.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { ensureTurnServers } from '../../../core/webrtc/turnServers.ts';
import { waitForIceGathering } from '../../../core/webrtc/waitForIceGathering.ts';
import { sessionDetail, sessionStatusChanged } from '../../sessions/sessionsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { isCutOff } from '../../contacts/isCutOff.ts';
import { armTimeout } from './armTimeout.ts';
import { tries } from './tries.ts';
import { SessionStatus } from '../../sessions/types.ts';
import { SignalType } from '../../../core/signaling/types.ts';
import { errorMessage } from '../app/errorMessage.ts';

// Contact id -> when our current attempt started preparing (before its connection exists).
const preparing = new Map<string, number>();

// An attempt that is still alive. One that got stuck (e.g. the phone froze the app in the middle of it) doesn't
// count, so it can't block new attempts forever.
const attemptAlive = (id: string) => {
  const started = preparing.get(id);
  const session = sessions.get(id);

  return (started !== undefined && performance.now() - started < PREPARE_TIMEOUT_MS)
    || (session !== undefined && !session.opened && performance.now() - session.restartedAt < PATH_TIMEOUT_MS);
};

// Tries to open a direct connection to a contact by sending an offer to their mailbox.
// If they are online, their app answers on its own.
export const connectContact = (id: string): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const contact = getState().contacts.list.find(c => c.id === id);
  const status = getState().sessions.status[id];

  // Offline on purpose while a backup runs (see goOffline), or no network at all: back online, everyone we want to
  // reach is tried (see connectWaiting).
  if (getState().app.paused || !getState().app.online) {
    return;
  }

  // Blocked: we never reach out to them (see blockContact), but to deliver our Delete chat for everyone.
  if (!contact || isCutOff(getState().contacts, id) || status === SessionStatus.Connected
    || (status === SessionStatus.Connecting && attemptAlive(id))) {
    return;
  }

  const old = sessions.get(id);
  const started = performance.now();
  const attempt = { count: (tries.get(id)?.count ?? 0) + 1, at: started, sent: false };

  tries.set(id, attempt);
  preparing.set(id, started);
  dispatch(sessionStatusChanged({ key: id, status: SessionStatus.Connecting }));
  dispatch(sessionDetail({ key: id, detail: { key: 'connect.preparing' } }));

  try {
    await ensureTurnServers();
  } finally {
    if (preparing.get(id) === started) {
      preparing.delete(id);
    }
  }

  // Their offer arrived while we waited, and is being answered.
  if (sessions.get(id) !== old) {
    return;
  }

  // Blocked while we waited.
  if (isCutOff(getState().contacts, id)) {
    dispatch(sessionStatusChanged({ key: id, status: SessionStatus.Idle }));
    dispatch(sessionDetail({ key: id, detail: null }));

    return;
  }

  if (old) {
    closeSession(old);
  }

  const polite = isPolite(contact);
  const session = createSession({ key: id, sid: nanoid(), outgoing: true, polite }, dispatch);

  bindChannel(session, session.peer.createDataChannel(CONTROL_LABEL), dispatch);

  try {
    await session.peer.setLocalDescription(await session.peer.createOffer());
    await waitForIceGathering(session.peer, true);

    // An offer from them arrived meanwhile and replaced this attempt.
    if (sessions.get(id) !== session || !session.peer.localDescription) {
      return;
    }

    session.sentOffer = session.peer.localDescription.sdp;
    session.signaled = true;

    const relays = await sendSignal(contact, { t: SignalType.Offer, sid: session.sid, sdp: session.sentOffer });

    attempt.sent = true;

    // Replaced by their attempt while the request was on its way.
    if (sessions.get(id) !== session) {
      return;
    }

    dispatch(sessionDetail({ key: id, detail: { key: 'connect.asked', values: { relays, total: RELAYS.length } } }));
  } catch (err) {
    console.error('Could not reach contact', err);
    closeSession(session);
    dispatch(sessionStatusChanged({ key: id, status: SessionStatus.Offline }));
    dispatch(sessionDetail({ key: id, detail: errorMessage(err, 'connect.notSent') }));

    return;
  }

  dispatch(armTimeout(session));
};
