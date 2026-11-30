import { liveWatches } from '../../../core/location/liveWatches.ts';
import { blockedSet } from '../../contacts/contactsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { stopLiveLocation } from '../location/stopLiveLocation.ts';
import { disconnectContact } from './disconnectContact.ts';

// Blocks contact `id` without deleting them: a call with them ends, the connection closes, and from now on we neither
// listen on their mailboxes (see refreshMailboxes) nor connect to them (see connectContact). Nothing is sent to them,
// so to them we look offline. Our live locations in the chat stop where they are.
export const blockContact = (id: string): AppThunk => (dispatch) => {
  dispatch(blockedSet({ id, blocked: true }));
  dispatch(disconnectContact(id));
  liveWatches.forEach((live, messageId) => live.key === id && dispatch(stopLiveLocation(id, messageId)));
};
