import { hasToSend } from '../../chat/hasToSend.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';

// Connects to every contact we have something waiting for (see hasToSend, or a chat deleted for everyone), so it goes
// even if their chat isn't open: after unlocking, and when the device is back online.
export const connectWaiting = (): AppThunk => (dispatch, getState) => {
  const { contacts, chat } = getState();

  contacts.list.forEach(({ id, clearChat }) => {
    if (clearChat !== undefined || hasToSend(chat, id)) {
      void dispatch(connectContact(id));
    }
  });
};
