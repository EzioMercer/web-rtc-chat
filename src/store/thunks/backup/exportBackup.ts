import { backupFileName } from '../../../core/backup/backupFileName.ts';
import { backupWork } from '../../../core/backup/backupWork.ts';
import type { ByteSink } from '../../../core/backup/ByteSink.ts';
import { type CollectedBackup, collectBackup } from '../../../core/backup/collectBackup.ts';
import { openMemoryDownload } from '../../../core/backup/openMemoryDownload.ts';
import { openStreamDownload } from '../../../core/backup/openStreamDownload.ts';
import type { ChatChoice } from '../../../core/backup/types.ts';
import { writeBackup } from '../../../core/backup/writeBackup.ts';
import { heldContent } from '../../../core/history/heldContent.ts';
import { removeLostContent } from '../../../core/history/removeLostContent.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import { type MapList, mapStore } from '../../../core/map/mapStore.ts';
import { keepScreenOn } from '../../../utils/keepScreenOn.ts';
import { jobEnded, jobProgress, jobStarted } from '../../backup/backupSlice.ts';
import { JobKind } from '../../backup/JobKind.ts';
import type { BackupResult } from '../../backup/types.ts';
import type { AppThunk } from '../../store.ts';
import { errorMessage } from '../app/errorMessage.ts';
import { backupRun } from './backupRun.ts';
import { progressReporter } from './progressReporter.ts';

const KIND = JobKind.Making;

// Makes a backup of the chosen chats (and the saved map, `map`), locked with `password`, and downloads it, while the
// app is used: it holds the chats as they were when it began (see collectBackup). Resolves once its download has
// begun, with null, or with what went wrong before that; the rest goes on in the background (see BackupState.job), and
// its end says whether it worked (see BackupResult).
export const exportBackup = (
  choices: ChatChoice[],
  password: string,
  map = false,
): AppThunk<Promise<TextRef | null>> => async (dispatch, getState) => {
  const signal = backupRun.begin();
  let sink: ByteSink | null = null;

  let letSleep = () => undefined as void;

  dispatch(jobStarted({ kind: KIND, total: 0 }));

  const finish = (result: BackupResult | null) => {
    letSleep();
    heldContent.release();
    // Files deleted while it was made.
    removeLostContent().catch((err: unknown) => console.warn('Leftover files go after the next unlock', err));
    dispatch(jobEnded(result));
    backupRun.end();
  };

  // What went wrong.
  const failed = (err: unknown): TextRef => {
    sink?.abort();

    return signal.aborted ? { key: 'backup.stopped' } : errorMessage(err);
  };

  const write = async (to: ByteSink, backup: CollectedBackup, list: MapList | null): Promise<BackupResult> => {
    try {
      const report = progressReporter(done => dispatch(jobProgress(done)));
      const files = await writeBackup(to, password, backup, list, report, signal);

      return { kind: KIND, error: null, files };
    } catch (err) {
      return { kind: KIND, error: failed(err), files: 0 };
    }
  };

  try {
    letSleep = await keepScreenOn();

    const backup = await collectBackup(() => {
      const { contacts, chat, profile, settings } = getState();

      return { contacts: contacts.list, loaded: chat, choices, profile, tellSeen: settings.tellSeen };
    });
    const list = map ? structuredClone(await mapStore.list()) : null;
    const name = backupFileName();

    signal.throwIfAborted();
    sink = await openStreamDownload(name) ?? openMemoryDownload(name);
    signal.addEventListener('abort', sink.abort);
    dispatch(jobStarted({ kind: KIND, total: backupWork(backup, list) }));
    void write(sink, backup, list).then(finish);

    return null;
  } catch (err) {
    const error = failed(err);

    finish(null);

    return error;
  }
};
