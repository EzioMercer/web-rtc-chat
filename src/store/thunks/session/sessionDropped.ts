import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { closeSession } from '../../../core/webrtc/closeSession.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import type { Session } from '../../../core/webrtc/types.ts';
import { addNotice, connectionLost, fileFailed } from '../../chat/chatSlice.ts';
import { awaitedFiles } from '../../../core/webrtc/awaitedFiles.ts';
import { connectionFailed, disconnected } from '../../manual/manualSlice.ts';
import { failureDetail } from '../../../core/webrtc/failureDetail.ts';
import { sessionDetail, sessionLogged, sessionStatusChanged } from '../../sessions/sessionsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { endCall } from '../call/endCall.ts';
import { noteConnected } from '../contact/noteConnected.ts';
import { scheduleReconnect } from '../contact/scheduleReconnect.ts';
import { SessionStatus } from '../../sessions/types.ts';

const handled = new WeakSet<Session>();

// The connection closed or failed. Both events can fire for the same connection, so it is handled once.
export const sessionDropped = (session: Session): AppThunk => (dispatch, getState) => {
  const current = sessions.get(session.key);

  // Already replaced by a newer connection: nothing to update.
  if (handled.has(session) || (current && current !== session)) {
    return;
  }

  handled.add(session);

  const unexpected = !session.closing;
  const { key } = session;
  const detail = session.opened ? { key: 'connect.closed' as const } : failureDetail(session);

  closeSession(session);
  dispatch(connectionLost(key));
  // Their files offered on it whose bytes never started: they come again with the next connection.
  awaitedFiles.get(key)?.forEach(id => dispatch(fileFailed({ key, id })));
  awaitedFiles.delete(key);

  if (session.opened) {
    dispatch(noteConnected(key));
  }

  if (getState().call.key === key) {
    dispatch(endCall('notice.callEnded'));
  }

  if (key === MANUAL_KEY) {
    // Closed by "Start over": the manual screen was already reset.
    if (!unexpected) {
      return;
    }

    dispatch(session.opened ? disconnected() : connectionFailed());
    dispatch(addNotice({ key, notice: { key: 'notice.connectionClosed' } }));

    return;
  }

  // Closed on purpose (blocked, deleted, a backup, given up on): whoever closed it set the status.
  if (!unexpected) {
    return;
  }

  dispatch(sessionStatusChanged({ key, status: SessionStatus.Offline }));
  dispatch(sessionDetail({ key, detail }));
  dispatch(sessionLogged({ key, text: session.opened ? 'Direct connection closed.' : 'Every network path failed.' }));

  if (session.opened) {
    dispatch(scheduleReconnect(key));
  }
};
