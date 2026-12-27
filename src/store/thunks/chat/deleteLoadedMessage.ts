import { deleteFileBytes } from '../../../core/history/deleteFileBytes.ts';
import { memoryFileKey } from '../../../core/history/memoryFileKey.ts';
import { memoryFiles } from '../../../core/history/memoryFiles.ts';
import { unfinished } from '../../../core/media/smaller/unfinished.ts';
import { fileTransfers } from '../../../core/webrtc/fileTransfers.ts';
import { messageDeleted } from '../../chat/chatSlice.ts';
import { letsDelete } from '../../contacts/letsDelete.ts';
import { editEnded } from '../../ui/uiSlice.ts';
import { stillToSend } from '../../../core/chat/stillToSend.ts';
import { MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import type { AppThunk } from '../../store.ts';
import { stopLiveWatch } from '../location/stopLiveWatch.ts';
import { findMessage } from './findMessage.ts';
import { sendOrConnect } from './sendOrConnect.ts';

// Deletes one message on this device ("Delete for me", or "Don't send" for ours still going out): the other side
// keeps theirs. A file still travelling stops, and its content is freed and deleted from storage. Our live location
// stops following us.
// `everyone`: it goes from their device too (Delete for everyone), one of theirs only if they let us (see letsDelete).
// What they must still hear of it (that, a half-sent file of ours taken back, a live location's stop) is in the marker
// it leaves (see markerLeft), sent now and again until they confirm it.
// Its replies and the message it answers forget it (see unlink): they must be loaded (see deleteMessages). One being
// edited stops being edited: the box gets back what was written before.
export const deleteLoadedMessage = (key: string, id: string, everyone = false): AppThunk => (
  dispatch,
  getState,
) => {
  const message = dispatch(findMessage(key, id));

  if (!message) {
    return;
  }

  const reachesThem = message.from === MessageAuthor.Me
    || (message.from === MessageAuthor.Peer && letsDelete(getState().contacts, key));

  if (message.kind === MessageKind.File) {
    const file = memoryFileKey(key, id);

    fileTransfers.get(file)?.();
    fileTransfers.delete(file);
    unfinished.get(file)?.();
    memoryFiles.delete(file);

    if (message.url) {
      URL.revokeObjectURL(message.url);
    }

    void deleteFileBytes(key, id).catch((err: unknown) => console.error('File not deleted', err));
  }

  stopLiveWatch(id);
  dispatch(messageDeleted({ key, id, everyone: everyone && reachesThem }));

  if (getState().ui.editing[key]?.id === id) {
    dispatch(editEnded(key));
  }

  const marker = dispatch(findMessage(key, id));

  if (marker) {
    dispatch(sendOrConnect(key, stillToSend(marker)));
  }
};
