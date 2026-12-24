import { FileError } from '../../../core/chat/types.ts';
import type { FileRef } from '../../../core/history/contentArrivals.ts';
import { fileFailed } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';

// The backup being restored never had the content of these files (it was unreadable on the device that made it): they
// say so.
export const filesLost = (files: FileRef[]): AppThunk<Promise<void>> => async (dispatch) => {
  for (const chat of new Set(files.map(file => file.chat))) {
    const ids = files.filter(file => file.chat === chat).map(({ id }) => id);

    await dispatch(loadMessages(chat, ids));
    ids.forEach(id => dispatch(fileFailed({ key: chat, id, error: FileError.MissingInBackup })));
  }
};
