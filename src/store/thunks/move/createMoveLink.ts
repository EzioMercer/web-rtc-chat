import type { AppDispatch } from '../../store.ts';
import { STUN_SERVERS } from '../../../core/webrtc/config.ts';
import type { Link, Session } from '../../../core/webrtc/types.ts';
import { wirePeer } from '../session/wirePeer.ts';

// A second connection for `session`'s call to move to. No TURN servers: if it opens, the path is direct.
export const createMoveLink = (session: Session, dispatch: AppDispatch): Link => {
  const peer = new RTCPeerConnection({ iceServers: STUN_SERVERS });

  wirePeer(session, peer, dispatch);

  return {
    peer,
    channel: null,
    senders: [],
    screenSender: null,
    remoteStream: null,
    iceServers: [],
    ourRelay: null,
    theirRelay: false,
  };
};
