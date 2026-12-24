import { chatOf } from '../../../core/chat/chatOf.ts';
import { canForward } from '../../../core/chat/canForward.ts';
import { isMessageText } from '../../../core/chat/isMessageText.ts';
import { marksForwarded } from '../../../core/chat/marksForwarded.ts';
import { messageIndex } from '../../../core/chat/messageIndex.ts';
import { type Message, MessageKind } from '../../../core/chat/types.ts';
import { isBlocked } from '../../contacts/isBlocked.ts';
import { isSavedChat } from '../../contacts/isSavedChat.ts';
import { placeOf } from '../../chat/placeOf.ts';
import type { AppThunk } from '../../store.ts';
import { sendLocation } from '../location/sendLocation.ts';
import { findMessage } from './findMessage.ts';
import { forwardFile } from './forwardFile.ts';
import { sendMessage } from './sendMessage.ts';

// What the Forward window asks for: the mark (on those that would get one) and a note to send after them.
type Choice = {
  mark: boolean;
  note: string;
};

// Forwards messages `ids` of chat `from` to each chat in `to` (a contact's, or Notes), in their order in that chat (not
// the order they were chosen in): each a new message of ours at the end of that chat, with the time it is sent and no
// reply link, going like any other of ours. A live location goes as its last place, once. Each gets the mark when asked
// for and it is theirs or was forwarded already (see marksForwarded). The note follows them all, once, as a text of its
// own. Blocked contacts are left out, and so is what can't be forwarded.
export const forwardMessages = (from: string, ids: string[], to: string[], { mark, note }: Choice): AppThunk<
  Promise<void>
> => async (dispatch, getState) => {
  const list = chatOf(getState().chat, from).messages;
  const messages = ids
    .map(id => dispatch(findMessage(from, id)))
    .filter((message): message is Message => message !== undefined && canForward(message))
    .sort((a, b) => messageIndex(list, a.id) - messageIndex(list, b.id));
  const words = note.trim();

  if (!messages.length) {
    return;
  }

  for (const key of to) {
    const { contacts } = getState();

    if (isSavedChat(contacts, key) && !isBlocked(contacts, key)) {
      for (const message of messages) {
        const forwarding = { forwarded: mark && marksForwarded(message) };

        if (message.kind === MessageKind.Text) {
          dispatch(sendMessage(key, message.text, forwarding));
        } else if (message.kind === MessageKind.Location) {
          dispatch(sendLocation(key, placeOf(message), { forwarding }));
        } else if (message.kind === MessageKind.File) {
          // One after another, so each chat gets them in order and the note last.
          await dispatch(forwardFile(from, message, key, forwarding));
        }
      }

      if (isMessageText(words)) {
        dispatch(sendMessage(key, words, { forwarded: false }));
      }
    }
  }
};
