import { getCamera } from '../../../core/webrtc/getCamera.ts';
import { isRearCamera } from '../../../core/webrtc/isRearCamera.ts';
import { replaceCamera } from '../../../core/webrtc/replaceCamera.ts';
import { senderKind } from '../../../core/webrtc/senderKind.ts';
import { media, sessions } from '../../../core/webrtc/state.ts';
import { TrackKind } from '../../../core/webrtc/TrackKind.ts';
import { cameraChanged } from '../../call/callSlice.ts';
import { addNotice } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { sendCallState } from './sendCallState.ts';
import { CallStatus } from '../../call/types.ts';

// Opens our camera in a call that has none working (an audio call, a video call answered with audio only, or the
// camera failed) and sends it. Their side shows it once their call state says our camera is on.
export const startCamera = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const { key, status } = getState().call;
  const session = key ? sessions.get(key) : undefined;
  const stream = media.localStream;
  const was = stream?.getVideoTracks()[0];

  if (!key || !session || !stream || status !== CallStatus.Active) {
    return;
  }

  let track: MediaStreamTrack;

  try {
    track = await getCamera();
  } catch {
    dispatch(addNotice({ key, notice: { key: 'notice.cameraFailed' } }));

    return;
  }

  // The call ended, or another press already opened a camera.
  if (getState().call.key !== key || media.localStream !== stream || stream.getVideoTracks()[0] !== was) {
    track.stop();

    return;
  }

  try {
    if (was) {
      // A camera that stopped working: the new one goes where it went.
      await replaceCamera(session, was, track);
    } else {
      stream.addTrack(track);

      // A video slot this call already has (a screen shared earlier, which may still be on), or a new one (this
      // sends a new offer).
      const slot = session.senders.find(s => senderKind(session.peer, s) === TrackKind.Video);

      if (media.screen && media.screen.sender === slot) {
        media.screen.before = track;
      } else if (slot) {
        await slot.replaceTrack(track);
      } else {
        session.senders.push(session.peer.addTrack(track, stream));
      }
    }
  } catch {
    track.stop();
    stream.removeTrack(track);
    dispatch(addNotice({ key, notice: { key: 'notice.cameraFailed' } }));

    return;
  }

  session.log('Sending our camera');
  dispatch(cameraChanged({ rear: isRearCamera(track) }));
  dispatch(sendCallState());
};
