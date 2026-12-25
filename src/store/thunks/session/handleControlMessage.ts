import type { AppDispatch, AppThunk } from '../../store.ts';
import { isBlocked } from '../../contacts/isBlocked.ts';
import { receiveCallSignal } from '../call/receiveCallSignal.ts';
import { receiveLetDelete } from '../chat/receiveLetDelete.ts';
import { receiveLocationMove } from '../location/receiveLocationMove.ts';
import { receiveRotate } from '../contact/receiveRotate.ts';
import { receiveMove } from '../move/receiveMove.ts';
import { receiveProfile } from '../profile/receiveProfile.ts';
import { batchConfirmed } from './batchConfirmed.ts';
import { peerQueue } from './peerQueue.ts';
import { receiveBatch } from './receiveBatch.ts';
import { receiveRoute } from './receiveRoute.ts';
import { handleCandidate } from '../../../core/webrtc/handleCandidate.ts';
import { handleDescription } from '../../../core/webrtc/handleDescription.ts';
import { parseControl } from '../../../core/webrtc/parseControl.ts';
import { ControlType, CallAction, type Session } from '../../../core/webrtc/types.ts';

// All that is heard from a blocked contact.
const FROM_BLOCKED = new Set([ControlType.Ack, ControlType.Sdp, ControlType.Ice]);

const blocked = (key: string): AppThunk<boolean> => (_dispatch, getState) => isBlocked(getState().contacts, key);

// Routes a message received on `session`'s control channel, once checked (see parseControl). Those that add to the
// chat or change what is in it are handled one at a time, in the order they came (see peerQueue). A blocked contact's
// connection is open only to deliver our Delete chat for everyone (see sessionOpened): only its confirmation, and
// what keeps the connection itself up, is heard.
export const handleControlMessage = (session: Session, data: unknown, dispatch: AppDispatch) => {
  const { key } = session;
  const message = parseControl(data);

  if (!message || (dispatch(blocked(key)) && !FROM_BLOCKED.has(message.t))) {
    return;
  }

  switch (message.t) {
    case ControlType.Batch:
      void peerQueue.add(key, () => dispatch(receiveBatch(session, message)));
      break;
    case ControlType.Ack:
      dispatch(batchConfirmed(session, message.n));
      break;
    case ControlType.Sdp:
      handleDescription(key, message.description).catch(() => undefined);
      break;
    case ControlType.Ice:
      void handleCandidate(key, message.candidate);
      break;
    case ControlType.Call:
      // Whether they look at our video isn't shown anywhere, here neither (see pauseOurVideo).
      if (message.action !== CallAction.State && message.action !== CallAction.Watch) {
        session.log(`Call: they sent "${CallAction[message.action]}"`);
      }

      dispatch(receiveCallSignal(key, message));
      break;
    case ControlType.Rotate:
    case ControlType.RotateAck:
    case ControlType.RotateDone:
      dispatch(receiveRotate(key, message));
      break;
    case ControlType.Move:
      void dispatch(receiveMove(key, message));
      break;
    case ControlType.Route:
      void dispatch(receiveRoute(key, message.relay));
      break;
    case ControlType.Profile:
    case ControlType.ProfileAsk:
      void dispatch(receiveProfile(key, message));
      break;
    case ControlType.LetDelete:
      dispatch(receiveLetDelete(key, message.on));
      break;
    case ControlType.LocationMove:
      void peerQueue.add(key, () => dispatch(receiveLocationMove(key, message)));
      break;
  }
};
