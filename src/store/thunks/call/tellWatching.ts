import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { logToSession } from '../../../core/webrtc/logToSession.ts';
import { CallAction, ControlType } from '../../../core/webrtc/types.ts';
import { videoWanted } from '../../../core/webrtc/videoWanted.ts';
import { watchingTold } from '../../call/callSlice.ts';
import { CallStatus } from '../../call/types.ts';
import type { AppThunk } from '../../store.ts';

// In a call, tells their app when to stop sending their video, as nobody looks at it (`away`, see useAway), and when to
// send it again, if that is not what it knows already. Their voice always comes.
export const tellWatching = (away: boolean): AppThunk => (dispatch, getState) => {
  const { key, status, remoteCam, remoteScreen, watching: told } = getState().call;
  const watching = videoWanted(away && getState().settings.pauseUnseenVideo, remoteCam || remoteScreen, told);

  if (!key || status !== CallStatus.Active || watching === told
    || !sendControl(key, { t: ControlType.Call, action: CallAction.Watch, watching })) {
    return;
  }

  logToSession(key, watching ? 'Looking at their video again' : 'Asked for no video while nobody looks at it');
  dispatch(watchingTold(watching));
};
