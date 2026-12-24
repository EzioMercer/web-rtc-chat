import { messageMovedToEnd } from '../../chat/chatSlice.ts';
import { MessageAuthor } from '../../../core/chat/types.ts';
import type { AppThunk } from '../../store.ts';
import { findMessage } from './findMessage.ts';
import { sendOrConnect } from './sendOrConnect.ts';
import { stillToSend } from '../../../core/chat/stillToSend.ts';

// "Send again" for a file of ours that failed: it moves to the end, as written now, and goes like a new one (now, or
// when the connection opens).
export const sendAgain = (key: string, id: string): AppThunk => (dispatch) => {
  dispatch(messageMovedToEnd({ key, id }));

  const message = dispatch(findMessage(key, id));

  if (message?.from === MessageAuthor.Me) {
    dispatch(sendOrConnect(key, stillToSend(message)));
  }
};
