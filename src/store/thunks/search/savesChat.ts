import { historyState } from '../../../core/history/historyState.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { isSavedChat } from '../../contacts/isSavedChat.ts';
import type { AppThunk } from '../../store.ts';

// Whether chat `key` can be searched in the saved data; else what is loaded is all of it (a temporary identity's, the
// manual connection's).
export const savesChat = (key: string): AppThunk<boolean> => (_, getState) => isSaving() && historyState.loaded
  && isSavedChat(getState().contacts, key);
