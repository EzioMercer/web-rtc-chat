import { historySaver } from '../../../core/history/historySaver.ts';
import type { SearchScope } from '../../../core/search/SearchScope.ts';
import { data } from '../../../core/storage/data.ts';
import type { AppThunk } from '../../store.ts';
import { savesChat } from './savesChat.ts';
import { searchLoaded } from './searchLoaded.ts';

// The ids of the messages of chat `key` that have every word of `typed` (see askedPieces) in this
// `scope`, newest first, at most
// `limit`.
export const searchChat = (
  key: string,
  typed: string,
  scope: SearchScope,
  limit: number,
): AppThunk<Promise<string[]>> => async (dispatch) => {
  if (!dispatch(savesChat(key))) {
    return dispatch(searchLoaded(key, typed, scope, limit));
  }

  return historySaver.read(() => data.searchChat(key, typed, scope, limit));
};
