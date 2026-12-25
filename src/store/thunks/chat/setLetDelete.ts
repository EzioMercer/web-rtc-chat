import { letDeleteChosen } from '../../settings/settingsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { tellLetDelete } from './tellLetDelete.ts';

// Saves whether contacts may delete our messages from this device too, and tells every connected one (nothing to those
// we blocked). Contacts who are offline hear about it when they connect next; until then what they ask for still goes
// by our new choice (see receiveDelete).
export const setLetDelete = (on: boolean): AppThunk => (dispatch, getState) => {
  dispatch(letDeleteChosen(on));
  getState().contacts.list
    .filter(contact => !contact.blocked)
    .forEach(contact => dispatch(tellLetDelete(contact.id)));
};
