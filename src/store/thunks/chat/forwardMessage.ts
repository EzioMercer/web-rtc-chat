import { canForward } from '../../../core/chat/canForward.ts';
import { isMessageText } from '../../../core/chat/isMessageText.ts';
import { marksForwarded } from '../../../core/chat/marksForwarded.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { isBlocked } from '../../contacts/isBlocked.ts';
import { placeOf } from '../../chat/placeOf.ts';
import type { AppThunk } from '../../store.ts';
import { sendLocation } from '../location/sendLocation.ts';
import { findMessage } from './findMessage.ts';
import { forwardFile } from './forwardFile.ts';
import { sendMessage } from './sendMessage.ts';

// What the Forward window asks for: the mark (when the message would get one) and a note to send after it.
type Choice = {
  mark: boolean;
  note: string;
};

// Forwards message `id` of chat `from` to each contact in `to`: a new message of ours at the end of their chat, with
// the time it is sent and no reply link, going like any other of ours. A live location goes as its last place, once.
// It gets the mark when asked for and it is theirs or was forwarded already (see marksForwarded). The note follows it
// as a text of its own. Blocked contacts are left out.
export const forwardMessage = (from: string, id: string, to: string[], { mark, note }: Choice): AppThunk<
  Promise<void>
> => async (dispatch, getState) => {
  const message = dispatch(findMessage(from, id));

  if (!message || !canForward(message)) {
    return;
  }

  const forwarding = { forwarded: mark && marksForwarded(message) };
  const words = note.trim();

  for (const key of to) {
    const { contacts } = getState();

    if (contacts.list.some(contact => contact.id === key) && !isBlocked(contacts, key)) {
      if (message.kind === MessageKind.Text) {
        dispatch(sendMessage(key, message.text, forwarding));
      } else if (message.kind === MessageKind.Location) {
        dispatch(sendLocation(key, placeOf(message), { forwarding }));
      } else if (message.kind === MessageKind.File) {
        // One after another, so each chat gets the file before its note.
        await dispatch(forwardFile(from, message, key, forwarding));
      }

      if (isMessageText(words)) {
        dispatch(sendMessage(key, words, { forwarded: false }));
      }
    }
  }
};
