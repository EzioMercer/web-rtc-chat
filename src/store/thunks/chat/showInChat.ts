import type { AppThunk } from '../../store.ts';
import { contactPageClosed, goingToSet } from '../../ui/uiSlice.ts';
import { selectConversation } from './selectConversation.ts';

// Goes to message `id` of chat `key` from a contact's page: the page closes, the chat opens unless it is open, and its
// list goes to the message (see UiState.goingTo).
export const showInChat = (key: string, id: string): AppThunk => (dispatch, getState) => {
  dispatch(contactPageClosed());

  if (getState().ui.selected !== key) {
    dispatch(selectConversation(key));
  }

  dispatch(goingToSet({ key, id }));
};
