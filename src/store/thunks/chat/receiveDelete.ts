import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import { MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { awaitedFiles } from '../../../core/webrtc/awaitedFiles.ts';
import type { DeleteSignal } from '../../../core/webrtc/types.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { deleteMessage } from './deleteMessage.ts';
import { findMessage } from './findMessage.ts';

// They deleted one of their messages for everyone (see DeleteSignal): it goes here as Delete for me does (its replies
// become normal messages, a file stops coming and its content goes), leaving the marker that keeps a late copy out.
// Only theirs can be named: their ids are always `p.` ones here. One we don't have (it never came, or was deleted
// already) changes nothing.
export const receiveDelete = (key: string, signal: DeleteSignal): AppThunk<Promise<void>> => async (dispatch) => {
  const id = peerMessageId(signal.id);

  if (!id) {
    return;
  }

  await dispatch(loadMessages(key, [id]));

  const message = dispatch(findMessage(key, id));

  if (message && message.from === MessageAuthor.Peer && message.kind !== MessageKind.Deleted) {
    awaitedFiles.get(key)?.delete(id);
    await dispatch(deleteMessage(key, id));
  }
};
