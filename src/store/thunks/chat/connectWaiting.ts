import { FileStatus, type Message, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { waitingMessages } from '../../chat/waitingMessages.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';

// Ours that goes when the connection opens (see sendPending).
const toSend = (message: Message) => {
  if (message.kind === MessageKind.Deleted) {
    return message.stop !== undefined;
  }

  if (message.from !== MessageAuthor.Me) {
    return false;
  }

  if (message.kind === MessageKind.File) {
    return message.status === FileStatus.Waiting;
  }

  if (message.kind === MessageKind.Location && message.stopUntil !== undefined) {
    return true;
  }

  return Boolean(message.pending && !message.unsent);
};

// Connects to every contact we have something waiting for (messages, files, a live location's stop), so it goes
// even if their chat isn't open: after unlocking, and when the device is back online. Only the waiting lists are
// looked at.
export const connectWaiting = (): AppThunk => (dispatch, getState) => {
  const { contacts, chat } = getState();

  contacts.list.forEach(({ id }) => {
    if (waitingMessages(chat, id).some(toSend)) {
      void dispatch(connectContact(id));
    }
  });
};
