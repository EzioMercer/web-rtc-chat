import { historySaver } from '../../../core/history/historySaver.ts';
import { historyState } from '../../../core/history/historyState.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { nearestOf } from '../../../core/search/nearestOf.ts';
import type { Found } from '../../../core/search/types.ts';
import { data } from '../../../core/storage/data.ts';
import type { AppThunk } from '../../store.ts';
import { loadedMessages } from './loadedMessages.ts';
import { savesChat } from './savesChat.ts';

// The best `limit` messages of all chats that have every word of `typed` (see askedPieces): by how near they are to it
// (see groupOf), those alike newest first. The saved ones are looked up by their words in the saved data, once
// everything waiting is saved.
export const searchMessages = (typed: string, limit: number): AppThunk<Promise<Found[]>> =>
  async (dispatch, getState) => {
    const loaded = Object.keys(getState().chat).filter(key => !dispatch(savesChat(key)));
    const found = await nearestOf(dispatch(loadedMessages(loaded)), typed, limit);

    if (!isSaving() || !historyState.loaded) {
      return found;
    }

    const saved = await historySaver.read(() => data.search(typed, limit));

    return found.length ? [...found, ...saved].sort((a, b) => a.group - b.group || b.at - a.at).slice(0, limit) : saved;
  };
