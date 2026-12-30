import { historySaver } from '../../../core/history/historySaver.ts';
import { historyState } from '../../../core/history/historyState.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { nearestOf } from '../../../core/search/nearestOf.ts';
import type { SearchScope } from '../../../core/search/SearchScope.ts';
import type { Found } from '../../../core/search/types.ts';
import { data } from '../../../core/storage/data.ts';
import type { AppThunk } from '../../store.ts';
import { loadedMessages } from './loadedMessages.ts';
import { savesChat } from './savesChat.ts';

// The best `limit` messages of all chats that have every word of `typed` (see askedPieces): by how near they are to it
// (see groupOf), those alike newest first. The saved ones are looked up by their words in the saved data, once
// everything waiting is saved. What is written meanwhile doesn't wait for a long search. Aborted, it finds nothing.
export const searchMessages = (
  typed: string,
  scope: SearchScope,
  limit: number,
  signal: AbortSignal,
): AppThunk<Promise<Found[]>> =>
  async (dispatch, getState) => {
    const loaded = Object.keys(getState().chat).filter(key => !dispatch(savesChat(key)));
    const found = await nearestOf(dispatch(loadedMessages(loaded)), typed, scope, limit, signal);

    if (!isSaving() || !historyState.loaded) {
      return found;
    }

    await historySaver.flush();

    if (signal.aborted) {
      return [];
    }

    const saved = await data.search(typed, scope, limit, signal);

    return found.length ? [...found, ...saved].sort((a, b) => a.group - b.group || b.at - a.at).slice(0, limit) : saved;
  };
