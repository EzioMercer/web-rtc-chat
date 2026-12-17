import { FileStatus, type Message, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { waitingMessages } from '../../chat/waitingMessages.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';

// Ours that goes when the connection opens (see sendPending), our reaction to theirs included.
const toSend = (message: Message) => {
  if (message.kind === MessageKind.Deleted) {
    return message.stop !== undefined || Boolean(message.tell);
  }

  if (message.reactions?.telling) {
    return true;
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

  return Boolean(message.pending);
};

// Connects to every contact we have something waiting for (messages, files, a live location's stop, a delete for
// everyone, a chat deleted for everyone, a change of the shared pins, a reaction), so it goes even if their chat isn't
// open: after unlocking, and when the device is back online. Only the waiting lists and the pins' changes are looked
// at.
export const connectWaiting = (): AppThunk => (dispatch, getState) => {
  const { contacts, chat } = getState();

  contacts.list.forEach(({ id, clearChat }) => {
    if (clearChat !== undefined || chat.pins[id]?.sending?.length || waitingMessages(chat, id).some(toSend)) {
      void dispatch(connectContact(id));
    }
  });
};
