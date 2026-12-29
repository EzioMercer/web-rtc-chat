import { Permission } from '../../../core/privacy/types.ts';
import { hiddenChosen } from '../../profile/profileSlice.ts';
import { letDeleteChosen, tellSeenChosen } from '../../settings/settingsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { changeWhoMay } from './changeWhoMay.ts';

// Saves the choice for everyone about a permission, all our contacts (`may`) or nobody, and tells those it changed for.
// The exceptions to the other choice stay, for when it is made again.
export const setEveryoneMay = (permission: Permission, may: boolean): AppThunk<Promise<void>> => (
  dispatch,
  getState,
) => {
  switch (permission) {
    case Permission.ReadMarks:
      return dispatch(changeWhoMay(permission, tellSeenChosen(may)));
    case Permission.DeleteOurs:
      return dispatch(changeWhoMay(permission, letDeleteChosen(may)));
    default: {
      const others = getState().profile.hidden.filter(part => part !== permission);

      return dispatch(changeWhoMay(permission, hiddenChosen(may ? others : [...others, permission])));
    }
  }
};
