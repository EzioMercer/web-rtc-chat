import { letDeleteHeard } from '../../contacts/contactsSlice.ts';
import { letsDelete } from '../../contacts/letsDelete.ts';
import type { AppThunk } from '../../store.ts';

// They told us whether we may delete their messages from their device too (see LetDeleteSignal): kept with the contact,
// which is saved only when it changed, as they say it at every connection.
export const receiveLetDelete = (id: string, on: boolean): AppThunk => (dispatch, getState) => {
  if (letsDelete(getState().contacts, id) !== on) {
    dispatch(letDeleteHeard({ id, on }));
  }
};
