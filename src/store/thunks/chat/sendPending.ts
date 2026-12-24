import { chatOf } from '../../../core/chat/chatOf.ts';
import { now } from '../../../core/time/now.ts';
import { messagesExpired } from '../../chat/chatSlice.ts';
import { waitingSignals } from '../../chat/waitingSignals.ts';
import type { AppThunk } from '../../store.ts';
import { sendSignals } from './sendSignals.ts';

// The connection (re)opened: send everything the other side hasn't confirmed (see waitingSignals). If something
// already arrived (only the confirmation was lost), the other side ignores the copy.
export const sendPending = (key: string): AppThunk => (dispatch, getState) => {
  dispatch(messagesExpired(now()));
  dispatch(sendSignals(key, waitingSignals(chatOf(getState().chat, key))));
};
