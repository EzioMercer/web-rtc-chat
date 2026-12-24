import { pinReach } from '../../../core/chat/pinReach.ts';
import { PinReach } from '../../../core/chat/types.ts';
import { messagePinned } from '../../chat/chatSlice.ts';
import { ChatReach } from '../../contacts/ChatReach.ts';
import { reachOf } from '../../contacts/reachOf.ts';
import type { AppThunk } from '../../store.ts';
import { findMessage } from '../chat/findMessage.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { sendChange } from '../chat/sendChange.ts';

// Pins a message on this device, or for everyone (see Pins): then it goes now if the connection is open, and whenever
// one opens until they confirm it. For everyone only where it can be (see pinReach, reachOf).
export const pinMessage = (key: string, id: string, everyone: boolean): AppThunk => (dispatch, getState) => {
  const message = dispatch(findMessage(key, id));
  const reach = message ? pinReach(message) : PinReach.None;
  const shared = everyone && reach === PinReach.Everyone && reachOf(getState().contacts, key) === ChatReach.Everyone;

  if (reach === PinReach.None) {
    return;
  }

  dispatch(messagePinned({ key, id, everyone: shared }));

  if (shared) {
    dispatch(sendChange(key, id, ControlType.Pin));
  }
};
