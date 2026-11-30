import { blockedSet } from '../../contacts/contactsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { refreshMailboxes } from '../signal/refreshMailboxes.ts';
import { connectContact } from './connectContact.ts';

// Unblocks contact `id`: we listen on their mailboxes again, then try to connect, so what waited on either side goes.
export const unblockContact = (id: string): AppThunk<Promise<void>> => async (dispatch) => {
  dispatch(blockedSet({ id, blocked: false }));
  // Listening before we ask, so their answer can't be missed.
  await dispatch(refreshMailboxes());
  await dispatch(connectContact(id));
};
