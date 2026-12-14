import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import { MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { awaitedFiles } from '../../../core/webrtc/awaitedFiles.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { AckOf, ControlType, type DeleteSignal } from '../../../core/webrtc/types.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { deleteMessage } from './deleteMessage.ts';
import { findMessage } from './findMessage.ts';

// They deleted one of their messages for everyone (see DeleteSignal): it goes here as Delete for me does (its replies
// become normal messages, a file stops coming and its content goes), leaving the marker that keeps a late copy out.
// Only theirs can be named: their ids are always `p.` ones here. Confirmed once done, also when we don't have it (it
// never came, or it was deleted already).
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

  sendControl(key, { t: ControlType.Ack, id: signal.id, of: AckOf.Delete });
};
