import type { Contact } from '../../../core/contacts/types.ts';
import { renewRelays } from '../../../core/nostr/renewRelays.ts';
import { sendSignal } from '../../../core/signaling/sendSignal.ts';
import { MANUAL_KEY, RESCUE_RETRY_MS, RESCUE_TIMEOUT_MS, STUN_SERVERS } from '../../../core/webrtc/config.ts';
import { configureIce } from '../../../core/webrtc/configureIce.ts';
import { errorText } from '../../../core/webrtc/errorText.ts';
import { isWorking } from '../../../core/webrtc/isWorking.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { ensureTurnServers, turnServers } from '../../../core/webrtc/turnServers.ts';
import type { Session } from '../../../core/webrtc/types.ts';
import { waitForIceGathering } from '../../../core/webrtc/waitForIceGathering.ts';
import type { AppThunk } from '../../store.ts';
import { checkRoute } from './checkRoute.ts';
import { sessionDropped } from './sessionDropped.ts';
import { SignalType } from '../../../core/signaling/types.ts';

// Ends the search if the connection works (again): a new path was found, or the old one came back.
export const finishRescue = (session: Session): AppThunk => (dispatch) => {
  if (session.rescueSince === null || !isWorking(session.peer)) {
    return;
  }

  session.log(`Found a path again after ${((performance.now() - session.rescueSince) / 1000).toFixed(1)}s.`);
  session.rescueSince = null;
  void dispatch(checkRoute(session));
};

// Marks `session` as looking for a new path. If none is found in time, the connection is dropped and built again
// from scratch (the usual reconnect). Returns false if it was already looking.
export const startRescue = (session: Session, reason: string): AppThunk<boolean> => (dispatch) => {
  if (session.rescueSince !== null) {
    return false;
  }

  const since = performance.now();

  session.rescueSince = since;
  session.restartedAt = since;
  session.log(reason);

  window.setTimeout(() => {
    // This search is over; one that began since has its own time.
    if (session.rescueSince !== since) {
      return;
    }

    // A search that finished without the browser reporting a change (the path was fine by then).
    dispatch(finishRescue(session));

    if (sessions.get(session.key) === session && session.rescueSince !== null) {
      session.log(`No new path within ${RESCUE_TIMEOUT_MS / 1000}s; starting over.`);
      dispatch(sessionDropped(session));
    }
  }, RESCUE_TIMEOUT_MS);

  return true;
};

// Gives the connection fresh TURN credentials, so the next path search can use the relay. With `policy`, that
// search also offers only relay addresses ('relay') or every kind ('all').
export const refreshIceServers = async (session: Session, policy?: RTCIceTransportPolicy) => {
  await ensureTurnServers();

  const fresh = turnServers();
  const renew = fresh.length > 0 && fresh !== session.iceServers;
  const changes: RTCConfiguration = renew ? { iceServers: [...STUN_SERVERS, ...fresh] } : {};

  if (policy && session.peer.getConfiguration().iceTransportPolicy !== policy) {
    changes.iceTransportPolicy = policy;
  }

  if (Object.keys(changes).length > 0 && configureIce(session, changes) && renew) {
    session.iceServers = fresh;
  }
};

// One search for a new path: a request with our new addresses, sent through the relays, which are tested meanwhile, as
// their connections are often dead by now too (the network changed). `again`: the last one couldn't be sent. Returns
// whether that is worth trying again: false once it went out, or when another search or a call setup is half done
// (that one carries on).
const askForPath = (session: Session, contact: Contact, again: boolean): AppThunk<Promise<boolean>> => async (
  dispatch,
) => {
  const { key, peer } = session;
  const relaysReady = renewRelays();

  // The path is broken anyway, so every kind is tried, even in a call that stayed on the relay (see watchPaths).
  await refreshIceServers(session, 'all');

  const free = peer.signalingState === 'stable' || (again && peer.signalingState === 'have-local-offer');

  if (!free || sessions.get(key) !== session) {
    return false;
  }

  try {
    session.makingOffer = true;
    session.signaled = false;
    await peer.setLocalDescription(await peer.createOffer({ iceRestart: true }));
  } catch (err) {
    session.log(`Could not start the new path search: ${errorText(err)}`);

    return false;
  } finally {
    session.makingOffer = false;
  }

  // The first addresses go in the request, later ones after it (see wirePeer).
  await waitForIceGathering(peer, true);
  await relaysReady;

  if (sessions.get(key) !== session || peer.localDescription?.type !== 'offer') {
    return false;
  }

  try {
    const { sdp } = peer.localDescription;

    session.signaled = true;
    await sendSignal(contact, { t: SignalType.Path, sid: session.sid, type: 'offer', sdp });
    dispatch(finishRescue(session));
    session.log('Sent the new path search through the relays.');

    return false;
  } catch (err) {
    session.log(`Could not send the new path search: ${errorText(err)}`);

    return true;
  }
};

// The open connection lost its network path (the browser says "disconnected"). Instead of waiting for it to fail
// and building a new connection, search for a new path right away, direct or through TURN, keeping the
// connection (chat and calls go on once found). The search request goes through the relays, since the broken
// connection can't carry it; while it can't be sent (the network isn't back yet), it is tried again. Both sides may
// start at once; the usual rule (the polite side yields) settles it.
export const rescuePath = (session: Session): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const { key } = session;
  const contact = getState().contacts.list.find(c => c.id === key);

  if (key === MANUAL_KEY || !contact || !session.opened || sessions.get(key) !== session
    || !dispatch(startRescue(session, 'Lost the network path. Looking for a new one (direct or TURN)…'))) {
    return;
  }

  let again = false;

  while (session.rescueSince !== null && sessions.get(key) === session) {
    again = await dispatch(askForPath(session, contact, again));

    if (!again) {
      return;
    }

    await new Promise(resolve => window.setTimeout(resolve, RESCUE_RETRY_MS));
  }
};
