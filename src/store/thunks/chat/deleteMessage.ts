import { deleteFileBytes } from '../../../core/history/deleteFileBytes.ts';
import { memoryFileKey } from '../../../core/history/memoryFileKey.ts';
import { memoryFiles } from '../../../core/history/memoryFiles.ts';
import { fileTransfers } from '../../../core/webrtc/fileTransfers.ts';
import { messageDeleted } from '../../chat/chatSlice.ts';
import { editEnded } from '../../ui/uiSlice.ts';
import { FileStatus, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import type { AppThunk } from '../../store.ts';
import { stopLiveLocation } from '../location/stopLiveLocation.ts';
import { stopLiveWatch } from '../location/stopLiveWatch.ts';
import { connectContact } from '../contact/connectContact.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { findMessage } from './findMessage.ts';
import { loadMessages } from '../pages/loadMessages.ts';

// Deletes one message on this device ("Delete for me", or "Don't send" for ours still going out): the other side
// keeps theirs. A file still travelling stops, and its content is freed and deleted from storage; one of ours that
// hasn't arrived is withdrawn on their side too, if the connection is open (they show it from its offer). Our live
// location stops being shared first; if they haven't confirmed the stop, it is sent when the connection opens, until
// their side would end it anyway (see messageDeleted).
// `everyone`: one of ours goes from their device too (Delete for everyone): they are told, again whenever a connection
// opens, until they confirm it (see DeletedMessage.tell); a live location of ours then just stops following us, as
// theirs ends with the message.
// Its replies and the message it answers are read first if they aren't loaded, so they forget it (see unlink). One
// being edited stops being edited: the box gets back what was written before.
export const deleteMessage = (key: string, id: string, everyone = false): AppThunk<Promise<void>> => async (
  dispatch,
  getState,
) => {
  const found = dispatch(findMessage(key, id));

  if (!found) {
    return;
  }

  if (found.kind !== MessageKind.Deleted) {
    await dispatch(loadMessages(key, [...found.replies ?? [], found.replyTo]));
  }

  const message = dispatch(findMessage(key, id));

  if (!message) {
    return;
  }

  if (message.kind === MessageKind.File) {
    const file = memoryFileKey(key, id);

    fileTransfers.get(file)?.();
    fileTransfers.delete(file);
    memoryFiles.delete(file);

    if (message.url) {
      URL.revokeObjectURL(message.url);
    }

    void deleteFileBytes(key, id).catch((err: unknown) => console.error('File not deleted', err));

    // Ours, not arrived: they may show it already (see FileOfferSignal), and it won't come.
    if (message.from === MessageAuthor.Me && message.status !== FileStatus.Done) {
      sendControl(key, { t: ControlType.FileStop, id });
    }
  }

  const tell = everyone && message.from === MessageAuthor.Me;

  if (message.kind === MessageKind.Location && message.from === MessageAuthor.Me) {
    if (tell) {
      stopLiveWatch(id);
    } else {
      dispatch(stopLiveLocation(key, id));
    }
  }

  dispatch(messageDeleted({ key, id, everyone: tell }));

  if (getState().ui.editing[key]?.id === id) {
    dispatch(editEnded(key));
  }

  if (tell && !sendControl(key, { t: ControlType.Delete, id }) && key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }
};
