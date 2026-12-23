import { chatSnapshot } from '../../../core/history/chatSnapshot.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { isSavedChat } from '../../contacts/isSavedChat.ts';
import type { AppThunk } from '../../store.ts';

// Saves chat `key` as it is now, without waiting for more changes (see historySaver.schedule). Whether nothing of it is
// left unsaved: also true where nothing is ever saved (a temporary identity, the manual connection).
export const saveChatNow = (key: string): AppThunk<Promise<boolean>> => (_dispatch, getState) => (
  isSavedChat(getState().contacts, key)
    ? historySaver.saveNow(key, () => chatSnapshot(getState().chat, key))
    : Promise.resolve(true)
);
