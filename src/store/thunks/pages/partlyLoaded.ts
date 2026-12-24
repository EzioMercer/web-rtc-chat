import { chatOf } from '../../../core/chat/chatOf.ts';
import { historyState } from '../../../core/history/historyState.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import type { AppThunk } from '../../store.ts';

// Whether chat `key` has saved messages that aren't loaded (see Chat.gaps), so a question about the whole chat
// (its days, a date) needs the saved data; otherwise what is loaded is all of it.
export const partlyLoaded = (key: string): AppThunk<boolean> => (_, getState) => isSaving() && historyState.loaded
  && chatOf(getState().chat, key).gaps.length > 0;
