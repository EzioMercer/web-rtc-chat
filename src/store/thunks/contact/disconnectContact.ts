import { closeSession } from '../../../core/webrtc/closeSession.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { sessionStatusChanged } from '../../sessions/sessionsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { endCall } from '../call/endCall.ts';
import { SessionStatus } from '../../sessions/types.ts';

// Ends a call with contact `id` and closes our connection to them on purpose (it doesn't reconnect by itself).
export const disconnectContact = (id: string): AppThunk => (dispatch, getState) => {
  const session = sessions.get(id);

  if (getState().call.key === id) {
    dispatch(endCall('notice.callEnded'));
  }

  if (session) {
    closeSession(session);
  }

  dispatch(sessionStatusChanged({ key: id, status: SessionStatus.Idle }));
};
