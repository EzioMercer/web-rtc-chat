import type { AppThunk } from '../../store.ts';
import type { ChatGoal } from '../../ui/types.ts';
import { contactPageClosed, findEnded, goalSet } from '../../ui/uiSlice.ts';
import { loadAround } from '../pages/loadAround.ts';
import { selectConversation } from './selectConversation.ts';

// Shows a message of a chat, asked for from outside it: one a search found, or one on a contact's page, which closes.
// The chat opens, unless it is open. The message is read first, so the chat never shows its newest ones on the way:
// they would count as seen. One that is gone meanwhile: the chat opens as always.
export const showInChat = (goal: ChatGoal): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const { key, id } = goal;

  dispatch(contactPageClosed());

  const there = await dispatch(loadAround(key, id)).catch((err: unknown) => {
    console.warn('The chat could not be read', err);

    return false;
  });

  if (getState().ui.selected !== key) {
    dispatch(selectConversation(key, there ? goal : undefined));
  } else if (there) {
    dispatch(findEnded());
    dispatch(goalSet(goal));
  }
};
