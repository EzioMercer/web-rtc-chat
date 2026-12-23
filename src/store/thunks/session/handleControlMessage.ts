import { messageDelivered, pinDelivered, reactionDelivered } from '../../chat/chatSlice.ts';
import { toTheirId } from '../../chat/toTheirId.ts';
import type { AppDispatch, AppThunk } from '../../store.ts';
import { isBlocked } from '../../contacts/isBlocked.ts';
import { chatDeleteConfirmed } from '../chat/chatDeleteConfirmed.ts';
import { receiveChatDelete } from '../chat/receiveChatDelete.ts';
import { receiveDelete } from '../chat/receiveDelete.ts';
import { receiveCallSignal } from '../call/receiveCallSignal.ts';
import { receiveFileOffer } from '../chat/receiveFileOffer.ts';
import { receiveFileStop } from '../chat/receiveFileStop.ts';
import { receivePeerText } from '../chat/receivePeerText.ts';
import { receiveLocation } from '../location/receiveLocation.ts';
import { receiveLocationMove } from '../location/receiveLocationMove.ts';
import { receiveLocationStop } from '../location/receiveLocationStop.ts';
import { receiveRotate } from '../contact/receiveRotate.ts';
import { receiveMove } from '../move/receiveMove.ts';
import { receiveProfile } from '../profile/receiveProfile.ts';
import { peerQueue } from './peerQueue.ts';
import { receiveEdit } from '../chat/receiveEdit.ts';
import { receivePin } from '../pin/receivePin.ts';
import { receiveReaction } from '../reaction/receiveReaction.ts';
import { receiveSeen } from '../seen/receiveSeen.ts';
import { receiveRoute } from './receiveRoute.ts';
import { handleCandidate } from '../../../core/webrtc/handleCandidate.ts';
import { handleDescription } from '../../../core/webrtc/handleDescription.ts';
import { parseControl } from '../../../core/webrtc/parseControl.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { AckOf, ControlType, CallAction } from '../../../core/webrtc/types.ts';

const blocked = (key: string): AppThunk<boolean> => (_dispatch, getState) => isBlocked(getState().contacts, key);

// Routes a message received on `key`'s control channel, once checked (see parseControl). Those that add to the chat
// or change what is in it are handled one at a time, in the order they came (see peerQueue). A blocked contact's
// connection is open only to deliver our Delete chat for everyone (see sessionOpened): only its confirmation, and
// what keeps the connection itself up, is heard.
export const handleControlMessage = (key: string, data: unknown, dispatch: AppDispatch) => {
  const message = parseControl(data);

  if (!message) {
    return;
  }

  if (dispatch(blocked(key)) && !(message.t === ControlType.Ack && message.of === AckOf.ChatDelete)
    && message.t !== ControlType.Sdp && message.t !== ControlType.Ice) {
    return;
  }

  switch (message.t) {
    case ControlType.Text:
      void peerQueue.add(key, () => dispatch(receivePeerText(key, message)));
      break;
    case ControlType.Ack:
      if (message.of === AckOf.ChatDelete) {
        dispatch(chatDeleteConfirmed(key, message.id));
      } else if (message.of === AckOf.Pin || message.of === AckOf.Unpin) {
        dispatch(pinDelivered({ key, id: toTheirId(message.id), on: message.of === AckOf.Pin }));
      } else if (message.of === AckOf.React) {
        dispatch(reactionDelivered({ key, id: toTheirId(message.id), emoji: message.e ?? '' }));
      } else {
        dispatch(messageDelivered({ key, id: message.id, of: message.of, v: message.v }));
      }

      break;
    case ControlType.Sdp:
      handleDescription(key, message.description).catch(() => undefined);
      break;
    case ControlType.Ice:
      void handleCandidate(key, message.candidate);
      break;
    case ControlType.Call:
      if (message.action !== CallAction.State) {
        sessions.get(key)?.log(`Call: they sent "${CallAction[message.action]}"`);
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
    case ControlType.Location:
      void peerQueue.add(key, () => dispatch(receiveLocation(key, message)));
      break;
    case ControlType.LocationMove:
      void peerQueue.add(key, () => dispatch(receiveLocationMove(key, message)));
      break;
    case ControlType.LocationStop:
      void peerQueue.add(key, () => dispatch(receiveLocationStop(key, message)));
      break;
    case ControlType.FileOffer:
      void peerQueue.add(key, () => dispatch(receiveFileOffer(key, message)));
      break;
    case ControlType.FileStop:
      void peerQueue.add(key, () => dispatch(receiveFileStop(key, message)));
      break;
    case ControlType.Delete:
      void peerQueue.add(key, () => dispatch(receiveDelete(key, message)));
      break;
    case ControlType.Edit:
      void peerQueue.add(key, () => dispatch(receiveEdit(key, message)));
      break;
    case ControlType.Pin:
    case ControlType.Unpin:
      void peerQueue.add(key, () => dispatch(receivePin(key, message)));
      break;
    case ControlType.React:
      void peerQueue.add(key, () => dispatch(receiveReaction(key, message)));
      break;
    case ControlType.Seen:
      void peerQueue.add(key, () => dispatch(receiveSeen(key, message)));
      break;
    case ControlType.ChatDelete:
      void peerQueue.add(key, () => dispatch(receiveChatDelete(key, message)));
      break;
  }
};
