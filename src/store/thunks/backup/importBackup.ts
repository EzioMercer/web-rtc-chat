import type { RecordReader } from '../../../core/backup/createRecordReader.ts';
import { openRecords } from '../../../core/backup/openRecords.ts';
import type { RestorePlan } from '../../../core/backup/RestorePlan.ts';
import { restoreText } from '../../../core/backup/restoreText.ts';
import type { BackupInfo } from '../../../core/backup/types.ts';
import { createIdentity } from '../../../core/identity/createIdentity.ts';
import { forgetIdentity } from '../../../core/identity/forgetIdentity.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import type { ProtectionChoice } from '../../../core/identity/types.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import { keepScreenOn } from '../../../utils/keepScreenOn.ts';
import { coverEnded, coverProgress, coverStarted } from '../../backup/backupSlice.ts';
import type { AppThunk } from '../../store.ts';
import { errorMessage } from '../app/errorMessage.ts';
import { backupRun } from './backupRun.ts';
import { bringFiles } from './bringFiles.ts';
import { goOffline } from './goOffline.ts';
import { goOnline } from './goOnline.ts';
import { progressReporter } from './progressReporter.ts';
import { takeRestored } from './takeRestored.ts';

// Restores chats from a backup opened with readBackupPreview. Its text first: the app is covered and offline until all
// of it is read, checked and saved, and nothing changes if that fails or is stopped. Resolves then, with null, or with
// what went wrong; the files come after, while the app is used (see bringFiles). On the setup screen `fresh` is the
// protection for the new identity, which is created first and saved only if the text is restored (then openRestored
// opens the app).
export const importBackup = (
  file: Blob,
  { key, info }: { key: CryptoKey; info: BackupInfo },
  plan: RestorePlan,
  fresh: ProtectionChoice | null,
): AppThunk<Promise<TextRef | null>> => async (dispatch, getState) => {
  if (fresh) {
    try {
      await createIdentity(fresh, false);
      // What was saved before is gone, also what a restore just before this one brought.
      historySaver.reset();
    } catch (err) {
      forgetIdentity();

      return errorMessage(err);
    }
  }

  const signal = backupRun.begin();
  const letSleep = await keepScreenOn();
  let records: RecordReader | null = null;
  let error: TextRef | null = null;

  dispatch(coverStarted({ title: 'backup.restoring', total: info.textBytes }));

  try {
    if (!fresh) {
      await dispatch(goOffline());
    }

    records = await openRecords(file, key);

    const report = progressReporter(done => dispatch(coverProgress(done)));
    const { contacts, profile, settings } = getState();
    const ours = { profile, tellSeen: settings.tellSeen };
    const restored = await restoreText(records, plan, contacts.list, ours, report, signal);

    await dispatch(takeRestored(restored));
  } catch (err) {
    records?.cancel();
    records = null;
    error = signal.aborted ? { key: 'restore.stopped' } : errorMessage(err);
  }

  letSleep();
  dispatch(coverEnded());

  if (!fresh) {
    await dispatch(goOnline());
  } else if (error) {
    forgetIdentity();
  }

  if (records) {
    void dispatch(bringFiles(records, info.id, info.map ?? 0, signal));
  } else {
    backupRun.end();
  }

  return error;
};
