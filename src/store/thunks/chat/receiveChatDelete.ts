import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { AckOf, type ChatDeleteSignal, ControlType } from '../../../core/webrtc/types.ts';
import { chatClearDone } from '../../contacts/contactsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { removeChat } from './removeChat.ts';

// They deleted the whole chat for everyone (see ChatDeleteSignal): it goes here as Delete chat does, theirs and ours,
// without asking (the open chat closes). A copy of a request already done (its confirmation was lost) deletes nothing
// new. Confirmed once done.
export const receiveChatDelete = (key: string, signal: ChatDeleteSignal): AppThunk => (dispatch, getState) => {
  const contact = getState().contacts.list.find(c => c.id === key);

  if (!contact) {
    return;
  }

  if (contact.clearedBy !== signal.id) {
    dispatch(removeChat(key));
    dispatch(chatClearDone({ id: key, request: signal.id }));
  }

  sendControl(key, { t: ControlType.Ack, id: signal.id, of: AckOf.ChatDelete });
};
