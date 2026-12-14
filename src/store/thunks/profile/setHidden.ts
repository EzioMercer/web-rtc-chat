import type { ProfilePart } from '../../../core/profile/types.ts';
import { hiddenChosen } from '../../profile/profileSlice.ts';
import type { AppThunk } from '../../store.ts';
import { offerProfileToAll } from './offerProfileToAll.ts';

// Saves whether nobody sees a part of our profile and tells every connected contact: a part hidden now is removed
// from their device, one shown again comes back. Contacts who are offline hear about it when they connect next.
export const setHidden = (part: ProfilePart, hidden: boolean): AppThunk<Promise<void>> => async (
  dispatch,
  getState,
) => {
  const now = getState().profile.hidden.filter(p => p !== part);

  dispatch(hiddenChosen(hidden ? [...now, part] : now));
  await dispatch(offerProfileToAll());
};
