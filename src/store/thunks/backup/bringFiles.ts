import type { RecordReader } from '../../../core/backup/createRecordReader.ts';
import { restoreFiles } from '../../../core/backup/restoreFiles.ts';
import { chatOf } from '../../../core/chat/chatOf.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { restores } from '../../../core/history/restores.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import { keepScreenOn } from '../../../utils/keepScreenOn.ts';
import { jobEnded, jobProgress, jobStarted } from '../../backup/backupSlice.ts';
import { JobKind } from '../../backup/JobKind.ts';
import type { AppThunk } from '../../store.ts';
import { errorMessage } from '../app/errorMessage.ts';
import { backupRun } from './backupRun.ts';
import { filesLost } from './filesLost.ts';
import { progressReporter } from './progressReporter.ts';
import { syncRestores } from './syncRestores.ts';

const KIND = JobKind.Restoring;

// The second half of a restore (see restoreText), while the app is used: brings the files of backup `id` that are still
// to come, and its saved map (`mapBytes`, 0: none), from `records`, read up to the end of the text. Ends the run begun
// for it (see backupRun). What didn't come, for whatever reason, is told, and comes when the same backup is chosen
// again (see bringMissing).
export const bringFiles = (
  records: RecordReader,
  id: string,
  mapBytes: number,
  signal: AbortSignal,
): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const missing = () => getState().backup.missing.find(entry => entry.id === id);

  dispatch(syncRestores());

  const total = (missing()?.bytes ?? 0) + mapBytes;

  if (!total) {
    records.cancel();
    backupRun.end();

    return;
  }

  dispatch(jobStarted({ kind: KIND, total }));

  const letSleep = await keepScreenOn();
  let error: TextRef | null = null;

  try {
    await restoreFiles(records, id, {
      map: mapBytes > 0,
      typeOf: (file) => {
        const message = messageById(chatOf(getState().chat, file.chat).messages, file.id);

        return message?.kind === MessageKind.File ? message.mime : '';
      },
      onProgress: progressReporter(done => dispatch(jobProgress(done))),
      onLost: files => void dispatch(filesLost(files)),
      signal,
    });
  } catch (err) {
    error = signal.aborted ? null : errorMessage(err);
  }

  await restores.tidy().catch((err: unknown) => console.warn('What came of a backup is noted at the next one', err));
  letSleep();
  dispatch(syncRestores());

  const files = missing()?.files ?? 0;

  dispatch(jobEnded(error || files ? { kind: KIND, error, files } : null));
  backupRun.end();
};
