import type { ProfilePart } from '../../../core/profile/types.ts';
import { visibilityChosen } from '../../profile/profileSlice.ts';
import type { AppThunk } from '../../store.ts';
import { offerProfileToAll } from './offerProfileToAll.ts';

// Saves which parts of our profile are hidden (and Hide all) and tells every connected contact: a part hidden now
// is removed from their device, one shown again comes back. Contacts who are offline hear about it when they connect
// next.
export const setVisibility = (hidden: ProfilePart[], hideAll: boolean): AppThunk<Promise<void>> => async (
  dispatch,
) => {
  dispatch(visibilityChosen({ hidden, hideAll }));
  await dispatch(offerProfileToAll());
};
