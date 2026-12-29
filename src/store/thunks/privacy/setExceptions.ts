import type { Permission } from '../../../core/privacy/types.ts';
import { exceptionsChosen } from '../../contacts/contactsSlice.ts';
import { everyoneMay } from '../../privacy/everyoneMay.ts';
import type { AppThunk } from '../../store.ts';
import { changeWhoMay } from './changeWhoMay.ts';

// Saves which contacts are an exception to the choice for everyone about a permission as it is now, and tells those it
// changed for.
export const setExceptions = (permission: Permission, ids: string[]): AppThunk<Promise<void>> => (
  dispatch,
  getState,
) => dispatch(changeWhoMay(
  permission,
  exceptionsChosen({ permission, everyone: everyoneMay(getState(), permission), ids }),
));
