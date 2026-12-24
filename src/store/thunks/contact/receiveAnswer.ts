import { type SignalMessage, SignalType } from '../../../core/signaling/types.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { describeCandidates } from '../../../core/webrtc/describeCandidates.ts';
import { addRemoteCandidates } from '../../../core/webrtc/addRemoteCandidates.ts';
import { takeEarlyCandidates } from '../../../core/webrtc/earlyCandidates.ts';
import { sessionDetail, sessionLogged } from '../../sessions/sessionsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from './connectContact.ts';
import { tries } from './tries.ts';

type Answer = Extract<SignalMessage, { t: SignalType.Answer }>;

// The contact answered our offer: the direct connection opens next. An answer to an attempt we gave up means that they
// are online now, only late (a relay kept our offer until they opened the app, or their network is slow): we ask again
// at once.
export const receiveAnswer = (id: string, answer: Answer): AppThunk<Promise<void>> => async (dispatch) => {
  const session = sessions.get(id);

  if (session?.sid !== answer.sid || session.peer.signalingState !== 'have-local-offer') {
    dispatch(sessionLogged({ key: id, text: 'Got an answer to an old attempt.' }));

    // Unless a newer attempt is on its way, or it is one of an earlier page of ours that a relay kept.
    if (!session && tries.has(id)) {
      void dispatch(connectContact(id));
    }

    return;
  }

  dispatch(sessionLogged({ key: id, text: `Their addresses: ${describeCandidates(answer.sdp)}` }));

  try {
    await session.peer.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
    await addRemoteCandidates(session, takeEarlyCandidates(id, answer.sid));
    dispatch(sessionDetail({ key: id, detail: { key: 'connect.answered' } }));
  } catch (err) {
    console.error('Could not apply answer', err);
  }
};
