import { stillToSend } from '../../../core/chat/stillToSend.ts';
import { waitingMessages } from '../../chat/waitingMessages.ts';
import type { AppThunk } from '../../store.ts';
import { chatForgotten, conversationSelected } from '../../ui/uiSlice.ts';
import { clearConversation } from './clearConversation.ts';
import { sendOrConnect } from './sendOrConnect.ts';
import { chatOf } from '../../../core/chat/chatOf.ts';

// Delete chat: its messages and files go from this device, so it leaves the chat list (see ContactList); they stay a
// contact, still connected and listened to, so the next message either way brings the chat back. The open chat
// closes first, or it would stay in the list, empty; the text and the reply being written in it go with it. Nothing
// is sent to them (Delete chat for everyone tells them: see deleteChatForEveryone) but what they must still hear of
// ours: a delete for everyone not confirmed yet, a half-sent file taken back, a live location's stop (see markerLeft).
export const removeChat = (id: string): AppThunk => (dispatch, getState) => {
  if (getState().ui.selected === id) {
    dispatch(conversationSelected(null));
  }

  dispatch(chatForgotten(id));
  dispatch(clearConversation(id, true));
  dispatch(sendOrConnect(id, waitingMessages(chatOf(getState().chat, id)).flatMap(stillToSend)));
};
