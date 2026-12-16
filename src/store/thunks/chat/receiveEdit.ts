import { editedOf } from '../../../core/chat/editedOf.ts';
import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import { MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { now } from '../../../core/time/now.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { AckOf, ControlType, type EditSignal } from '../../../core/webrtc/types.ts';
import { messageEdited } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { findMessage } from './findMessage.ts';

// They edited one of their texts or captions (see EditSignal): made here if it is the one after the last made, with
// their replies' and ours' places moved (see messageEdited); one made already is left out. Only theirs can be named:
// their ids are always `p.` ones here. The message and its replies are read first if they aren't loaded. Confirmed
// with its number, so they stop sending it and those before it (a message that comes later comes as it is now), but
// not one that came out of turn, with one before it missing here: they then send them all again, in order.
export const receiveEdit = (key: string, signal: EditSignal): AppThunk<Promise<void>> => async (dispatch) => {
  const id = peerMessageId(signal.id);

  if (!id) {
    return;
  }

  await dispatch(loadMessages(key, [id]));

  const found = dispatch(findMessage(key, id));

  if (found && found.from === MessageAuthor.Peer
    && (found.kind === MessageKind.Text || found.kind === MessageKind.File)) {
    if (signal.v > editedOf(found) + 1) {
      return;
    }

    await dispatch(loadMessages(key, found.replies ?? []));
    dispatch(messageEdited({ key, id, changes: signal.changes, v: signal.v, at: now() }));
  }

  sendControl(key, { t: ControlType.Ack, id: signal.id, of: AckOf.Edit, v: signal.v });
};
