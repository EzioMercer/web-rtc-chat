import { MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { Permission } from '../../../core/privacy/types.ts';
import { awaitedFiles } from '../../../core/webrtc/awaitedFiles.ts';
import type { DeleteSignal } from '../../../core/webrtc/types.ts';
import { contactMay } from '../../privacy/contactMay.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { deleteMessage } from './deleteMessage.ts';
import { findMessage } from './findMessage.ts';

// They deleted a message for everyone (see DeleteSignal): it goes here as Delete for me does (its replies become normal
// messages, a file stops coming or going and its content goes), theirs leaving the marker that keeps a late copy out.
// Ours goes only if we let this contact do that, as it is set now, whatever we told them before; the manual connection,
// which isn't a contact, never may. One we don't have (it never came, or was deleted already) changes nothing.
export const receiveDelete = (key: string, { id }: DeleteSignal): AppThunk<Promise<void>> => async (
  dispatch,
  getState,
) => {
  await dispatch(loadMessages(key, [id]));

  const message = dispatch(findMessage(key, id));
  const state = getState();
  const allowed = message?.from === MessageAuthor.Peer
    || (message?.from === MessageAuthor.Me
      && state.contacts.list.some(contact => contact.id === key)
      && contactMay(state, key, Permission.DeleteOurs));

  if (message && allowed && message.kind !== MessageKind.Deleted) {
    awaitedFiles.get(key)?.delete(id);
    await dispatch(deleteMessage(key, id));
  }
};
