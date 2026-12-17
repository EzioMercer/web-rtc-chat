import { pinReach } from '../../../core/chat/pinReach.ts';
import { PinReach } from '../../../core/chat/types.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { messagePinned } from '../../chat/chatSlice.ts';
import { isBlocked } from '../../contacts/isBlocked.ts';
import type { AppThunk } from '../../store.ts';
import { findMessage } from '../chat/findMessage.ts';
import { connectContact } from '../contact/connectContact.ts';
import { sendPinChange } from './sendPinChange.ts';

// Pins a message on this device, or for everyone (see Pins): then it goes now if the connection is open, and whenever
// one opens until they confirm it. For everyone only where it can be (see pinReach; not to a blocked contact).
export const pinMessage = (key: string, id: string, everyone: boolean): AppThunk => (dispatch, getState) => {
  const message = dispatch(findMessage(key, id));
  const reach = message ? pinReach(message) : PinReach.None;
  const shared = everyone && reach === PinReach.Everyone && !isBlocked(getState().contacts, key);

  if (reach === PinReach.None) {
    return;
  }

  dispatch(messagePinned({ key, id, everyone: shared }));

  if (shared && !sendPinChange(key, { id, on: true }) && key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }
};
