import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { messageUnpinned } from '../../chat/chatSlice.ts';
import { isBlocked } from '../../contacts/isBlocked.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';
import { sendPinChange } from './sendPinChange.ts';

// Unpins a message here (from both lists, see Pins); `everyone`: from their shared list too, told now if the
// connection is open and whenever one opens until they confirm it (not a blocked contact: then it is only here).
export const unpinMessage = (key: string, id: string, everyone: boolean): AppThunk => (dispatch, getState) => {
  const tell = everyone && !isBlocked(getState().contacts, key);

  dispatch(messageUnpinned({ key, id, everyone: tell }));

  if (tell && !sendPinChange(key, { id, on: false }) && key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }
};
