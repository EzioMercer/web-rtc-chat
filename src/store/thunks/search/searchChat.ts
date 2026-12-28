import { historySaver } from '../../../core/history/historySaver.ts';
import { data } from '../../../core/storage/data.ts';
import type { AppThunk } from '../../store.ts';
import { savesChat } from './savesChat.ts';
import { searchLoaded } from './searchLoaded.ts';

// The ids of the messages of chat `key` that have every word of `typed` (see askedWords), newest first, at most
// `limit`.
export const searchChat = (
  key: string,
  typed: string,
  limit: number,
): AppThunk<Promise<string[]>> => async (dispatch) => {
  if (!dispatch(savesChat(key))) {
    return (await dispatch(searchLoaded(typed, [key], limit))).map(({ id }) => id);
  }

  return historySaver.read(() => data.searchChat(key, typed, limit));
};
