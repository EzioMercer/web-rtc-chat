import { chatOf } from '../../../core/chat/chatOf.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import type { Message } from '../../../core/chat/types.ts';
import { goalSet } from '../../ui/uiSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadAround } from '../pages/loadAround.ts';

// Shows message `id` in the open chat `key`, found by a search for `words`, which are lit up until the search ends
// (null: it found nothing, so nothing is). Resolves to the message, if it is still there.
export const showFound = (
  key: string,
  id: string | null,
  words: string,
): AppThunk<Promise<Message | null>> => async (dispatch, getState) => {
  if (id === null) {
    dispatch(goalSet(null));

    return null;
  }

  if (!await dispatch(loadAround(key, id)) || getState().ui.finding !== key) {
    return null;
  }

  dispatch(goalSet({ key, id, words, stays: true }));

  return messageById(chatOf(getState().chat, key).messages, id) ?? null;
};
