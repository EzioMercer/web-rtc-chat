import { describeCandidateList } from './describeCandidateList.ts';
import { errorText } from './errorText.ts';
import { fitsDescription } from './fitsDescription.ts';
import type { Session } from './types.ts';

// Adds addresses of theirs that came through relays. Needs their offer/answer applied first; those of another one (a
// search for a path given up since) are left out.
export const addRemoteCandidates = async (session: Session, received: RTCIceCandidateInit[]) => {
  const candidates = received.filter(candidate => fitsDescription(session.peer, [candidate]));

  if (!candidates.length) {
    return;
  }

  session.log(`Got more of their addresses: ${describeCandidateList(candidates)}`);

  for (const candidate of candidates) {
    try {
      await session.peer.addIceCandidate(candidate);
    } catch (err) {
      session.log(`Could not add a network address: ${errorText(err)}`);
    }
  }
};
