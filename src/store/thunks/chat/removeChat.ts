import type { AppThunk } from '../../store.ts';
import { conversationSelected, replyEnded } from '../../ui/uiSlice.ts';
import { clearConversation } from './clearConversation.ts';

// Delete chat: its messages and files go from this device, so it leaves the chat list (see ContactList); they stay a
// contact, still connected and listened to, so the next message either way brings the chat back. The open chat
// closes first, or it would stay in the list, empty, and the text being written in it is lost with it; so is the
// reply being written. Nothing is sent to them (Delete chat for everyone tells them: see deleteChatForEveryone); our
// deletes for everyone they haven't confirmed still go (see conversationEmptied).
export const removeChat = (id: string): AppThunk => (dispatch, getState) => {
  if (getState().ui.selected === id) {
    dispatch(conversationSelected(null));
  }

  dispatch(replyEnded(id));
  dispatch(clearConversation(id, true));
};
