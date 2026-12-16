import { contactKeys } from '../../../core/identity/contactKeys.ts';
import { contactDeleted } from '../../contacts/contactsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { chatForgotten, conversationSelected } from '../../ui/uiSlice.ts';
import { clearConversation } from '../chat/clearConversation.ts';
import { disconnectContact } from './disconnectContact.ts';

export const deleteContact = (id: string): AppThunk => (dispatch, getState) => {
  dispatch(disconnectContact(id));

  if (getState().ui.selected === id) {
    dispatch(conversationSelected(null));
  }

  dispatch(chatForgotten(id));
  dispatch(clearConversation(id));
  dispatch(contactDeleted(id));
  contactKeys.delete(id);
};
