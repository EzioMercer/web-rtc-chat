import { chatSnapshot } from '../../../core/history/chatSnapshot.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import type { AppThunk } from '../../store.ts';

// Saves chat `key` as it is now, without waiting for more changes (see historySaver.schedule). Whether nothing of it is
// left unsaved: also true where nothing is ever saved (a temporary identity, the manual connection, which isn't a
// contact).
export const saveChatNow = (key: string): AppThunk<Promise<boolean>> => (_dispatch, getState) => (
  getState().contacts.list.some(contact => contact.id === key)
    ? historySaver.saveNow(key, () => chatSnapshot(getState().chat, key))
    : Promise.resolve(true)
);
