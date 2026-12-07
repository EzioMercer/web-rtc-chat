import { historyState } from '../../../core/history/historyState.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import type { AppThunk } from '../../store.ts';

// Whether chat `key` has saved messages that aren't loaded (see ChatState.gaps), so a question about the whole chat
// (its days, a date) needs the saved data; otherwise what is loaded is all of it.
export const partlyLoaded = (key: string): AppThunk<boolean> => (_, getState) => isSaving() && historyState.loaded
  && (getState().chat.gaps[key]?.length ?? 0) > 0;
