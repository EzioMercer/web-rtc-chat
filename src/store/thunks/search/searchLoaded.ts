import { SEARCH_PIECE } from '../../../core/search/config.ts';
import { litIn } from '../../../core/search/litIn.ts';
import { searchedText } from '../../../core/search/searchedText.ts';
import { pause } from '../../../utils/pause.ts';
import type { AppThunk } from '../../store.ts';
import { loadedMessages } from './loadedMessages.ts';

// The ids of the messages of a chat that isn't saved (a temporary identity's, the manual connection's), all loaded,
// that a search finds: the newest `limit` of them. Looked through in pieces, so the page never waits for a long one.
export const searchLoaded = (
  key: string,
  typed: string,
  limit: number,
): AppThunk<Promise<string[]>> => async (dispatch) => {
  const all = dispatch(loadedMessages([key]));
  const found: string[] = [];

  for (let i = 0; i < all.length && found.length < limit; i += 1) {
    if (litIn(searchedText(all[i].message), typed).all) {
      found.push(all[i].message.id);
    }

    if (i % SEARCH_PIECE === SEARCH_PIECE - 1) {
      await pause();
    }
  }

  return found;
};
