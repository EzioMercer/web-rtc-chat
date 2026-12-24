import { ControlType, type KeptSignal } from '../../../core/webrtc/types.ts';
import type { AppThunk } from '../../store.ts';
import { receiveChatDelete } from '../chat/receiveChatDelete.ts';
import { receiveDelete } from '../chat/receiveDelete.ts';
import { receiveEdit } from '../chat/receiveEdit.ts';
import { receiveFileOffer } from '../chat/receiveFileOffer.ts';
import { receiveFileStop } from '../chat/receiveFileStop.ts';
import { receivePeerText } from '../chat/receivePeerText.ts';
import { receiveLocation } from '../location/receiveLocation.ts';
import { receiveLocationStop } from '../location/receiveLocationStop.ts';
import { receivePin } from '../pin/receivePin.ts';
import { receiveSeen } from '../seen/receiveSeen.ts';
import { receiveReaction } from '../reaction/receiveReaction.ts';

// Makes one change of a batch of theirs in chat `key`. A copy of one made already changes nothing.
export const receiveChange = (key: string, signal: KeptSignal): AppThunk<Promise<void> | void> => (dispatch) => {
  switch (signal.t) {
    case ControlType.Text:
      return dispatch(receivePeerText(key, signal));
    case ControlType.Location:
      return dispatch(receiveLocation(key, signal));
    case ControlType.LocationStop:
      return dispatch(receiveLocationStop(key, signal));
    case ControlType.FileOffer:
      return dispatch(receiveFileOffer(key, signal));
    case ControlType.FileStop:
      return dispatch(receiveFileStop(key, signal));
    case ControlType.Delete:
      return dispatch(receiveDelete(key, signal));
    case ControlType.Edit:
      return dispatch(receiveEdit(key, signal));
    case ControlType.Pin:
    case ControlType.Unpin:
      return dispatch(receivePin(key, signal));
    case ControlType.React:
      return dispatch(receiveReaction(key, signal));
    case ControlType.Seen:
      return dispatch(receiveSeen(key, signal));
    case ControlType.ChatDelete:
      return dispatch(receiveChatDelete(key, signal));
    default:
      // A kind of change without its line here doesn't pass the type check.
      return signal satisfies never;
  }
};
