import { chatOf } from '../../../core/chat/chatOf.ts';
import { unreadLineSet } from '../../ui/uiSlice.ts';
import type { AppThunk } from '../../store.ts';

// The open conversation came into view again: the "Unread messages" line goes before what came while it was hidden
// (unless the line is already in this conversation: it stays where it was, above). What came is seen as it comes on
// screen (see messagesSeen).
export const seeConversation = (key: string): AppThunk => (dispatch, getState) => {
  const { chat, ui } = getState();
  const from = chatOf(chat, key).unread.from;

  if (from !== undefined && ui.unreadLine?.key !== key) {
    dispatch(unreadLineSet({ key, id: from }));
  }
};
