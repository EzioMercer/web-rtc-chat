import { memoryFileKey } from '../../../core/history/memoryFileKey.ts';
import { memoryFiles } from '../../../core/history/memoryFiles.ts';
import type { Making } from '../../../core/media/smaller/types.ts';
import { unfinished } from '../../../core/media/smaller/unfinished.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { fileMade } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { findMessage } from './findMessage.ts';
import { sendChange } from './sendChange.ts';

// Our message `id`, already in the chat, gets its smaller copy once it is made (`file` itself if there is none), and
// goes: now, or when the connection opens. Only the copy is kept: from then on the chosen file is nowhere in the app.
// Deleted meanwhile, nothing is left of it.
export const finishSmaller = (key: string, id: string, file: File, making: Making): AppThunk<Promise<void>> => async (
  dispatch,
) => {
  const transfer = memoryFileKey(key, id);

  unfinished.set(transfer, making.stop);

  const smaller = await making.done;

  unfinished.delete(transfer);

  const message = dispatch(findMessage(key, id));

  if (message?.kind !== MessageKind.File || message.making === undefined) {
    return;
  }

  const sent = smaller?.file ?? file;
  const frame = smaller?.frame ?? message.frame;

  memoryFiles.set(transfer, sent);
  dispatch(fileMade({
    key,
    id,
    made: {
      name: sent.name,
      size: sent.size,
      mime: sent.type,
      url: URL.createObjectURL(sent),
      ...(frame ? { frame } : {}),
    },
  }));

  if (message.url) {
    URL.revokeObjectURL(message.url);
  }

  dispatch(sendChange(key, id, ControlType.FileOffer));
};
