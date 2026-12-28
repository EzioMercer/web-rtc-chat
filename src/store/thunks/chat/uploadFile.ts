import { packFile } from '../../../core/compression/packFile.ts';
import { blobPieces } from '../../../core/history/blobPieces.ts';
import { fileFingerprint } from '../../../core/history/fileFingerprint.ts';
import { fileIndex } from '../../../core/history/fileIndex.ts';
import { loadFileBlob } from '../../../core/history/loadFileBlob.ts';
import { memoryFileKey } from '../../../core/history/memoryFileKey.ts';
import { openContent } from '../../../core/history/openContent.ts';
import { fileTransfers } from '../../../core/webrtc/fileTransfers.ts';
import { overRelayLimit } from '../../../core/webrtc/overRelayLimit.ts';
import { sendFile } from '../../../core/webrtc/sendFile.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { uploadTurn } from '../../../core/webrtc/uploadTurn.ts';
import { sendKept } from '../../../core/webrtc/sendKept.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import {
  fileCompleted,
  fileFailed,
  fileOffered,
  fileProgress,
  fileRestarted,
  fileWaiting,
} from '../../chat/chatSlice.ts';
import { FileError, FileStatus, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import type { AppThunk } from '../../store.ts';
import { findMessage } from './findMessage.ts';
import { checkRoute } from '../session/checkRoute.ts';
import { AppError } from '../../../core/i18n/AppError.ts';
import { fileOffer } from '../../../core/chat/fileOffer.ts';

// Progress is reported to the store at most this often (as a fraction of the file).
const PROGRESS_STEP = 0.01;

// Why sendFile stopped (see shouldStop).
const MOVED_TO_RELAY = 'Moved to the relay';
const DELETED = 'Deleted.';

// Sends our waiting file `id` from the start: right after it is chosen, again when the connection opens after it
// broke, or after Send again. It is offered on the control channel first, before anything waits, so the other side
// puts it among our texts and files in the order we sent them (see FileOfferSignal); its bytes then go over a data
// channel of its own, once it is its turn (see uploadTurn): only then is it read, a piece at a time, from this
// session's memory or from storage. Text-like files are zipped first; through the TURN relay only
// small ones go (counted zipped). It goes with its fingerprint, so content they and we already exchanged isn't sent
// again. One whose content is still to come from a backup goes once it is here (see filesArrived). While its smaller
// copy is still being made, only its place is offered, and it is offered again as what it became. When it can't go
// after all, the offer is withdrawn (see FileStopSignal). If the connection breaks, it waits for the next one (see
// sendPending).
export const uploadFile = (key: string, id: string): AppThunk<Promise<void>> => async (dispatch) => {
  const session = sessions.get(key);
  const transfer = memoryFileKey(key, id);

  const find = () => {
    const found = dispatch(findMessage(key, id));

    return found?.kind === MessageKind.File && found.from === MessageAuthor.Me ? found : undefined;
  };

  const message = find();

  // Waiting, or offered already while its smaller copy was being made.
  const goes = message?.status === FileStatus.Waiting
    || (message?.status === FileStatus.Transferring && message.queued);

  if (!message || !goes || session?.channel?.readyState !== 'open'
    || fileTransfers.has(transfer) || fileIndex.isAwaited(key, id)) {
    return;
  }

  // Only its place for now, once on each connection: it goes as soon as its smaller copy is made (see finishSmaller).
  if (message.making !== undefined) {
    if (message.status === FileStatus.Waiting) {
      sendKept(key, fileOffer(message));
      dispatch(fileOffered({ key, id }));
    }

    return;
  }

  let deleted = false;
  // Its content is missing or can't be read: trying again wouldn't help.
  let unread: FileError | null = null;

  const reading = <T>(work: Promise<T>): Promise<T> => work.catch((err: unknown) => {
    unread = err instanceof AppError ? FileError.MissingOnDevice : FileError.Unknown;

    throw err;
  });

  const stop = () => {
    deleted = true;
  };

  // Told again until they confirm it (see FileMessage.withdraw).
  const withdraw = () => sendKept(key, { t: ControlType.FileStop, id });

  // From now on it can be deleted (see deleteMessage), also while it is being read or zipped.
  fileTransfers.set(transfer, stop);
  sendKept(key, fileOffer(message));
  // On its way: they show it now, so from here on an edit is told, and deleting it takes it away there.
  dispatch(fileOffered({ key, id }));

  const finished = await uploadTurn(session, message.size);

  try {
    if (deleted) {
      return;
    }

    if (session.channel?.readyState !== 'open') {
      throw new Error('The connection closed before its turn');
    }

    dispatch(fileRestarted({ key, id }));

    if (session.route === null) {
      await dispatch(checkRoute(session));
    }

    const content = await reading(openContent(key, message));
    const zipped = await reading(packFile(message, () => loadFileBlob(key, message)));
    // So they can say they have it, or check what they got (see receiveFile).
    const hash = await reading(fileFingerprint(key, message));
    // What actually travels.
    const data = zipped ? blobPieces(zipped) : content;
    const wireSize = data.size;
    let reported = 0;

    if (deleted) {
      return;
    }

    if (overRelayLimit(session, wireSize)) {
      dispatch(fileFailed({ key, id, error: FileError.TooBigForRelay }));
      withdraw();

      return;
    }

    dispatch(fileRestarted({ key, id, packed: zipped ? wireSize : undefined }));

    const onProgress = (sent: number) => {
      if (sent - reported >= wireSize * PROGRESS_STEP) {
        reported = sent;
        dispatch(fileProgress({ key, id, transferred: sent }));
      }
    };

    // The path can change during a long transfer: a big file stops if the connection moves to the relay. It also
    // stops when we delete it.
    const shouldStop = () => {
      if (deleted) {
        return DELETED;
      }

      return overRelayLimit(session, wireSize) ? MOVED_TO_RELAY : null;
    };

    await sendFile(session.peer, id, { size: wireSize, read: n => reading(data.read(n)) }, {
      zipped: zipped !== null,
      onProgress,
      shouldStop,
      hash,
    });
    dispatch(fileCompleted({ key, id, url: find()?.url ?? null }));
  } catch (err) {
    if (deleted) {
      return;
    }

    const failed = err instanceof Error && err.message === MOVED_TO_RELAY ? FileError.MovedToRelay : unread;

    // Anything else broke the transfer (the connection, or the channel): it goes again with the next connection.
    if (failed !== null) {
      dispatch(fileFailed({ key, id, error: failed }));
      withdraw();
    } else {
      dispatch(fileWaiting({ key, id }));
    }
  } finally {
    if (fileTransfers.get(transfer) === stop) {
      fileTransfers.delete(transfer);
    }

    finished();
  }

  // A new connection opened while this one was used: its own try found this one still going, so it goes there now.
  if (sessions.get(key) !== session && find()?.status === FileStatus.Waiting) {
    void dispatch(uploadFile(key, id));
  }
};
