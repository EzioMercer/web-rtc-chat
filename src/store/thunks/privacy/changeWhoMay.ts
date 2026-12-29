import type { UnknownAction } from '@reduxjs/toolkit';
import { isAllowed } from '../../../core/privacy/isAllowed.ts';
import { Permission } from '../../../core/privacy/types.ts';
import { everyoneMay } from '../../privacy/everyoneMay.ts';
import type { AppThunk, RootState } from '../../store.ts';
import { tellLetDelete } from '../chat/tellLetDelete.ts';
import { offerProfile } from '../profile/offerProfile.ts';
import { stopTelling } from '../seen/stopTelling.ts';

// The contacts who may now.
const allowedNow = (state: RootState, permission: Permission) => {
  const everyone = everyoneMay(state, permission);

  return new Set(state.contacts.list.filter(contact => isAllowed(contact, permission, everyone)).map(({ id }) => id));
};

// Changes who may (`action`: another choice for everyone, or other exceptions to it), and does what follows for each
// contact whose own answer it changed. One who is offline hears about it when they connect (see sessionOpened); until
// then what they ask for already goes by the new choice.
export const changeWhoMay = (permission: Permission, action: UnknownAction): AppThunk<Promise<void>> => async (
  dispatch,
  getState,
) => {
  const before = allowedNow(getState(), permission);

  dispatch(action);

  const now = allowedNow(getState(), permission);
  const changed = getState().contacts.list.filter(({ id }) => before.has(id) !== now.has(id));

  switch (permission) {
    // Nobody is told of this one.
    case Permission.ReadMarks:
      dispatch(stopTelling());
      break;
    case Permission.DeleteOurs:
      changed.filter(contact => !contact.blocked).forEach(({ id }) => dispatch(tellLetDelete(id)));
      break;
    // Their device removes the part of our profile, or gets it.
    default:
      for (const { id } of changed) {
        await dispatch(offerProfile(id));
      }
  }
};
