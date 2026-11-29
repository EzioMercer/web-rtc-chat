import type { TextRef } from '../i18n/types.ts';
import { candidateSummary } from './candidateSummary.ts';
import { TURN_URL } from './config.ts';
import type { Session } from './types.ts';

// Why a connection attempt failed.
export const failureDetail = (session: Session): TextRef => {
  // Closed by us (going offline for a backup, say). Firefox then throws on reading its descriptions.
  if (session.peer.signalingState === 'closed') {
    return { key: 'connect.stopped' };
  }

  const { localDescription, remoteDescription } = session.peer;

  if (!remoteDescription) {
    return { key: 'connect.noAnswer' };
  }

  return {
    key: TURN_URL ? 'connect.noPathEvenTurn' : 'connect.noPathNeedsTurn',
    values: { yours: candidateSummary(localDescription?.sdp), theirs: candidateSummary(remoteDescription.sdp) },
  };
};
