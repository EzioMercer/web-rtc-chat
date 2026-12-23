import { keySafetyCode } from '../../../core/signaling/keySafetyCode.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { closeSession } from '../../../core/webrtc/closeSession.ts';
import { isBlocked } from '../../contacts/isBlocked.ts';
import { isCutOff } from '../../contacts/isCutOff.ts';
import { sendChatDelete } from '../chat/sendChatDelete.ts';
import { getFingerprints } from '../../../core/webrtc/getFingerprints.ts';
import type { Session } from '../../../core/webrtc/types.ts';
import { addNotice } from '../../chat/chatSlice.ts';
import { connected } from '../../manual/manualSlice.ts';
import { sessionDetail, sessionStatusChanged } from '../../sessions/sessionsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { noteConnected } from '../contact/noteConnected.ts';
import { reconnectAttempts } from '../contact/reconnectAttempts.ts';
import { startRotation } from '../contact/startRotation.ts';
import { offerProfile } from '../profile/offerProfile.ts';
import { sendPending } from '../chat/sendPending.ts';
import { tellSeen } from '../seen/tellSeen.ts';
import { checkRoute } from './checkRoute.ts';
import { markersAfterOpen } from './markersAfterOpen.ts';
import { watchPaths } from './watchPaths.ts';
import { SessionStatus } from '../../sessions/types.ts';

// The direct connection is open.
export const sessionOpened = (session: Session): AppThunk<Promise<void>> => async (dispatch, getState) => {
  // Blocked while it was being set up: it closes before anything is said.
  if (isCutOff(getState().contacts, session.key)) {
    closeSession(session);
    dispatch(sessionStatusChanged({ key: session.key, status: SessionStatus.Idle }));
    dispatch(sessionDetail({ key: session.key, detail: null }));

    return;
  }

  session.opened = true;

  // Our Delete chat for everyone goes first: whatever is sent after it stays.
  dispatch(sendChatDelete(session.key));

  // Blocked, opened only to deliver it: nothing else is said, and it closes once they confirm it (see
  // chatDeleteConfirmed).
  if (isBlocked(getState().contacts, session.key)) {
    return;
  }

  // Then, before anything of ours made from now on, every change they haven't confirmed, in order: an edit is only ever
  // made after those before it.
  dispatch(sendPending(session.key));

  await dispatch(checkRoute(session));

  // Chrome says right away when the path changes (e.g. after a path search); elsewhere the minute check notices.
  const ice = session.peer.sctp?.transport.iceTransport;

  ice?.addEventListener('selectedcandidatepairchange', () => void dispatch(checkRoute(session)));
  dispatch(watchPaths());

  // How far we have seen theirs, again: one told while the connection was down, or lost with it, goes now.
  dispatch(tellSeen(session.key));
  dispatch(markersAfterOpen(session));
  dispatch(noteConnected(session.key));

  if (session.key === MANUAL_KEY) {
    // No identities here, so the safety code comes from the two certificate fingerprints.
    const local = getFingerprints(session.peer.localDescription?.sdp).join(',');
    const remote = getFingerprints(session.peer.remoteDescription?.sdp).join(',');

    dispatch(connected(await keySafetyCode(local, remote)));
    dispatch(addNotice({ key: MANUAL_KEY, notice: { key: 'notice.connected' } }));

    return;
  }

  reconnectAttempts.delete(session.key);
  dispatch(sessionStatusChanged({ key: session.key, status: SessionStatus.Connected }));
  dispatch(sessionDetail({ key: session.key, detail: null }));
  dispatch(startRotation(session.key));
  void dispatch(offerProfile(session.key));
};
