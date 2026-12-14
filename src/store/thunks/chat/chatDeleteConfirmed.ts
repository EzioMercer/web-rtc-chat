import { chatClearConfirmed } from '../../contacts/contactsSlice.ts';
import { isCutOff } from '../../contacts/isCutOff.ts';
import type { AppThunk } from '../../store.ts';
import { disconnectContact } from '../contact/disconnectContact.ts';

// They confirmed our Delete chat for everyone. If we blocked them meanwhile, it was all the connection was for: it
// closes, and from now on they are blocked like any other (see isCutOff).
export const chatDeleteConfirmed = (key: string, request: string): AppThunk => (dispatch, getState) => {
  dispatch(chatClearConfirmed({ id: key, request }));

  if (isCutOff(getState().contacts, key)) {
    dispatch(disconnectContact(key));
  }
};
