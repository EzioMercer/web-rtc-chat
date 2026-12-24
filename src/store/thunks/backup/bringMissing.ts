import { checkSpace } from '../../../core/backup/checkSpace.ts';
import type { RecordReader } from '../../../core/backup/createRecordReader.ts';
import { openRecords } from '../../../core/backup/openRecords.ts';
import { skipText } from '../../../core/backup/skipText.ts';
import type { BackupInfo } from '../../../core/backup/types.ts';
import { restores } from '../../../core/history/restores.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import type { AppThunk } from '../../store.ts';
import { errorMessage } from '../app/errorMessage.ts';
import { backupRun } from './backupRun.ts';
import { bringFiles } from './bringFiles.ts';

// Goes on with a restore that was interrupted, from the same backup chosen again: brings only the files that aren't
// here, and touches no text. Resolves once they are on their way (see bringFiles), with null, or with what went wrong.
export const bringMissing = (
  file: Blob,
  { key, info }: { key: CryptoKey; info: BackupInfo },
): AppThunk<Promise<TextRef | null>> => async (dispatch, getState) => {
  const signal = backupRun.begin();
  const missing = getState().backup.missing.find(({ id }) => id === info.id);
  let records: RecordReader | null = null;

  try {
    await checkSpace(missing?.bytes ?? 0);
    records = await openRecords(file, key);
    await skipText(records, signal);
  } catch (err) {
    records?.cancel();
    backupRun.end();

    return errorMessage(err);
  }

  void dispatch(bringFiles(records, info.id, restores.get(info.id)?.map ? info.map ?? 0 : 0, signal));

  return null;
};
