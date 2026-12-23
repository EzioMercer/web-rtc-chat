import { NOTES_KEY } from '../../../core/chat/config.ts';
import { canEdit } from '../../../core/chat/canEdit.ts';
import { isMessageText } from '../../../core/chat/isMessageText.ts';
import { makeEdit } from '../../../core/chat/makeEdit.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import { FileStatus, MessageKind } from '../../../core/chat/types.ts';
import { now } from '../../../core/time/now.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { sendKept } from '../../../core/webrtc/sendKept.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { messageEdited } from '../../chat/chatSlice.ts';
import { linkable } from '../../chat/linkable.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { findMessage } from './findMessage.ts';

// Ours that never left (◷, see DeliveryMark; a file not offered yet; anything in Notes): the other side can't have it,
// so an edit is only a new text, with no number or mark.
const neverLeft = (key: string, id: string): AppThunk<boolean> => (dispatch) => {
  if (key === NOTES_KEY) {
    return true;
  }

  const message = dispatch(findMessage(key, id));

  if (message?.kind === MessageKind.Text) {
    return Boolean(message.pending && !message.sent && !message.tried);
  }

  return message?.kind === MessageKind.File && message.status === FileStatus.Waiting && !message.tried;
};

// Edits one of our texts or captions (see Edits): `text` is its new words, trimmed like a new text. Only what changed
// is kept and sent (see makeEdit), with its number, now if the connection is open and whenever one opens until they
// confirm it (see sendPending). Nothing happens for words that didn't change or couldn't be sent. Its replies are read
// first if they aren't loaded, as their places move with the words (see messageEdited). Returns whether it changed.
export const editMessage = (key: string, id: string, text: string): AppThunk<Promise<boolean>> => async (
  dispatch,
) => {
  const after = text.trim();
  const found = dispatch(findMessage(key, id));

  if (!linkable(found) || !canEdit(found) || !isMessageText(after)) {
    return false;
  }

  await dispatch(loadMessages(key, found.replies ?? []));

  const message = dispatch(findMessage(key, id));
  const before = message && canEdit(message) ? textOf(message) : undefined;
  const changes = before === undefined ? [] : makeEdit(before, after);

  if (!changes.length || (message?.kind !== MessageKind.Text && message?.kind !== MessageKind.File)) {
    return false;
  }

  if (dispatch(neverLeft(key, id))) {
    dispatch(messageEdited({ key, id, changes, at: now() }));

    return true;
  }

  const v = (message.edited ?? 0) + 1;

  dispatch(messageEdited({ key, id, changes, v, at: now() }));

  if (!sendKept(key, { t: ControlType.Edit, id, v, changes }) && key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }

  return true;
};
