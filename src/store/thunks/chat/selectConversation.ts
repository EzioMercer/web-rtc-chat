import { chatOf } from '../../../core/chat/chatOf.ts';
import { chatOpened } from '../../chat/chatSlice.ts';
import { conversationSelected, pickEnded, unreadLineSet } from '../../ui/uiSlice.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';
import { tries } from '../contact/tries.ts';

// Opens a conversation (or closes it, with null). Opening a contact checks whether they are online, by trying to
// connect, now and then again while it stays open (see connectWaiting): but for something waiting for them, that is the
// only time we "ask", nothing is published otherwise. Messages selected in the last one aren't any more.
export const selectConversation = (key: string | null): AppThunk => (dispatch, getState) => {
  const from = key ? chatOf(getState().chat, key).unread.from : undefined;

  dispatch(conversationSelected(key));
  dispatch(pickEnded());
  dispatch(unreadLineSet(key && from !== undefined ? { key, id: from } : null));

  if (!key) {
    return;
  }

  dispatch(chatOpened(key));

  if (getState().contacts.list.some(c => c.id === key)) {
    // The pauses between tries start short again.
    tries.delete(key);
    void dispatch(connectContact(key));
  }
};
