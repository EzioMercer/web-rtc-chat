import { attachWritten } from '../../../core/history/attachWritten.ts';
import { memoryFileKey } from '../../../core/history/memoryFileKey.ts';
import { memoryFiles } from '../../../core/history/memoryFiles.ts';
import { isVideo } from '../../../core/media/smaller/isVideo.ts';
import { smallerPhoto } from '../../../core/media/smaller/smallerPhoto.ts';
import { smallerVideo } from '../../../core/media/smaller/smallerVideo.ts';
import type { Smaller } from '../../../core/media/smaller/types.ts';
import { unfinished } from '../../../core/media/smaller/unfinished.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { FileError, MessageKind } from '../../../core/chat/types.ts';
import { fileFailed, fileMade, fileMaking } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { findMessage } from './findMessage.ts';
import { sendChange } from './sendChange.ts';
import { sinkFor } from './sinkFor.ts';

// Our message `id`, already in the chat, gets its smaller copy once it is made (`file` itself if it goes as it is), and
// goes: now, or when the connection opens. A video's is made only from here on. Only the copy is kept: from then on the
// chosen file is nowhere in the app. Deleted meanwhile, nothing is left of it. One that can't be made fails, and is
// taken back from their side.
export const finishSmaller = (key: string, id: string, file: File): AppThunk<Promise<void>> => async (dispatch) => {
  const transfer = memoryFileKey(key, id);
  const making = isVideo(file)
    ? smallerVideo(file, {
        sink: dispatch(sinkFor(key)),
        onPercent: percent => dispatch(fileMaking({ key, id, percent })),
      })
    : smallerPhoto(file);

  const made = async (): Promise<Smaller> => {
    const copy = await making.done;

    unfinished.delete(transfer);

    return copy ?? { name: file.name, size: file.size, mime: file.type, content: file };
  };

  // Saved already, piece by piece: only tied to its message (unless that is gone).
  const attached = async ({ row }: Smaller) => !row || !find() || await attachWritten(key, id, row);

  const find = () => {
    const message = dispatch(findMessage(key, id));

    return message?.kind === MessageKind.File && message.making !== undefined ? message : undefined;
  };

  unfinished.set(transfer, making.stop);

  try {
    const sent = await made();

    if (!await attached(sent)) {
      throw new Error('Nothing is saved any more');
    }

    const message = find();

    if (!message) {
      return;
    }

    const { name, size, mime, frame = message.frame, content } = sent;

    if (content) {
      memoryFiles.set(transfer, content);
    }

    dispatch(fileMade({
      key,
      id,
      made: { name, size, mime, url: content ? URL.createObjectURL(content) : null, ...(frame ? { frame } : {}) },
    }));

    if (message.url) {
      URL.revokeObjectURL(message.url);
    }

    dispatch(sendChange(key, id, ControlType.FileOffer));
  } catch (err) {
    console.warn('Not sent: it could not be made smaller', err);
    unfinished.delete(transfer);

    if (find()) {
      dispatch(fileFailed({ key, id, error: FileError.NotSmaller }));
      dispatch(sendChange(key, id, ControlType.FileStop));
    }
  }
};
