import type { FileRef } from '../../../core/history/contentArrivals.ts';
import type { AppThunk } from '../../store.ts';
import { uploadFile } from '../chat/uploadFile.ts';
import { syncRestores } from './syncRestores.ts';

// Small files come many a second: the screen follows at most this often.
const SYNC_MS = 250;

let timer = 0;

// The content of these files is here now, or won't come any more (see contentArrivals): the screen shows it a moment
// later, and ours still to be sent go, if their chat is connected (see uploadFile).
export const filesArrived = (files: FileRef[]): AppThunk => (dispatch) => {
  timer ||= window.setTimeout(() => {
    timer = 0;
    dispatch(syncRestores());
  }, SYNC_MS);

  files.forEach(({ chat, id }) => void dispatch(uploadFile(chat, id)));
};
