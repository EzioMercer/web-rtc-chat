import { isExcepted } from '../../../core/profile/isExcepted.ts';
import { isHidden } from '../../../core/profile/isHidden.ts';
import type { ProfilePart } from '../../../core/profile/types.ts';
import { exceptionsChosen } from '../../contacts/contactsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { offerProfile } from './offerProfile.ts';

// Saves which contacts are an exception to who sees a part of our profile now (nobody, or all our contacts), and tells
// those it changed for: their device removes the part, or gets it. One who is offline hears about it when they connect.
export const setExceptions = (part: ProfilePart, ids: string[]): AppThunk<Promise<void>> => async (
  dispatch,
  getState,
) => {
  const { profile, contacts } = getState();
  const hidden = isHidden(profile, part);
  const changed = contacts.list.filter(contact => isExcepted(contact, part, hidden) !== ids.includes(contact.id));

  if (!changed.length) {
    return;
  }

  dispatch(exceptionsChosen({ part, hidden, ids }));

  for (const { id } of changed) {
    await dispatch(offerProfile(id));
  }
};
