import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import { MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { now } from '../../../core/time/now.ts';
import type { EditSignal } from '../../../core/webrtc/types.ts';
import { messageEdited } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { findMessage } from './findMessage.ts';

// They edited one of their texts or captions (see EditSignal): made here if it is the one after the last made, with
// their replies' and ours' places moved (see messageEdited). One made already is left out, and so is one with another
// missing before it: they always send every edit we didn't confirm, in order, so only a bug or a cheating app makes
// one. Only theirs can be named: their ids are always `p.` ones here. The message and its replies are read first if
// they aren't loaded.
export const receiveEdit = (key: string, signal: EditSignal): AppThunk<Promise<void>> => async (dispatch) => {
  const id = peerMessageId(signal.id);

  if (!id) {
    return;
  }

  await dispatch(loadMessages(key, [id]));

  const found = dispatch(findMessage(key, id));

  if (found && found.from === MessageAuthor.Peer
    && (found.kind === MessageKind.Text || found.kind === MessageKind.File)) {
    await dispatch(loadMessages(key, found.replies ?? []));
    dispatch(messageEdited({ key, id, changes: signal.changes, v: signal.v, at: now() }));
  }
};
