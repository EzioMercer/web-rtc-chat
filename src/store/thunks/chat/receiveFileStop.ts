import { memoryFileKey } from '../../../core/history/memoryFileKey.ts';
import { awaitedFiles } from '../../../core/webrtc/awaitedFiles.ts';
import { fileTransfers } from '../../../core/webrtc/fileTransfers.ts';
import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import { FileStatus, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import type { FileStopSignal } from '../../../core/webrtc/types.ts';
import { peerFileWithdrawn } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { findMessage } from './findMessage.ts';

// They withdrew a file they offered (see FileStopSignal): what we show of it goes, unless it arrived whole. Its bytes
// still coming stop.
export const receiveFileStop = (key: string, signal: FileStopSignal): AppThunk<Promise<void>> => async (dispatch) => {
  const id = peerMessageId(signal.id);

  if (!id) {
    return;
  }

  await dispatch(loadMessages(key, [id]));

  const file = dispatch(findMessage(key, id));

  if (file?.kind !== MessageKind.File || file.from !== MessageAuthor.Peer || file.status === FileStatus.Done) {
    return;
  }

  awaitedFiles.get(key)?.delete(id);
  dispatch(peerFileWithdrawn({ key, id }));
  // After it went: a transfer that stops marks only a file still there as failed.
  fileTransfers.get(memoryFileKey(key, id))?.();
};
