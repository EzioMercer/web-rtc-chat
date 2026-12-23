import { backupFileName } from '../../../core/backup/backupFileName.ts';
import { backupWork } from '../../../core/backup/backupWork.ts';
import type { ByteSink } from '../../../core/backup/ByteSink.ts';
import { openMemoryDownload } from '../../../core/backup/openMemoryDownload.ts';
import { openStreamDownload } from '../../../core/backup/openStreamDownload.ts';
import type { ChatChoice } from '../../../core/backup/types.ts';
import { scanChats } from '../../../core/backup/scanChats.ts';
import { writeBackup } from '../../../core/backup/writeBackup.ts';
import { mapStore } from '../../../core/map/mapStore.ts';
import { keepScreenOn } from '../../../utils/keepScreenOn.ts';
import { backupEnded, backupStarted } from '../../backup/backupSlice.ts';
import type { AppThunk } from '../../store.ts';
import { errorMessage } from '../app/errorMessage.ts';
import { backupRun } from './backupRun.ts';
import { goOffline } from './goOffline.ts';
import { goOnline } from './goOnline.ts';
import { progressReporter } from './progressReporter.ts';
import type { TextRef } from '../../../core/i18n/types.ts';

// Makes a backup of the chosen chats (and the saved map, `map`), locked with `password`, and downloads it. The app
// is offline meanwhile. Resolves with what went wrong, or null when it worked.
export const exportBackup = (
  choices: ChatChoice[],
  password: string,
  map = false,
): AppThunk<Promise<TextRef | null>> => async (dispatch, getState) => {
  const controller = new AbortController();
  const release = await keepScreenOn();
  let sink: ByteSink | null = null;

  backupRun.controller = controller;
  dispatch(backupStarted({ title: 'backup.making', total: 0 }));

  try {
    await dispatch(goOffline());

    const { contacts, chat, profile, settings } = getState();
    const { scans } = await scanChats(choices.map(({ id }) => id), chat.conversations);
    const source = {
      contacts: contacts.list,
      loaded: chat.conversations,
      scans,
      choices,
      pins: chat.pins,
      profile,
      tellSeen: settings.tellSeen,
      map,
    };
    const name = backupFileName();
    const mapBytes = map ? await mapStore.size() : 0;

    dispatch(backupStarted({ title: 'backup.making', total: backupWork(source, mapBytes) }));
    sink = await openStreamDownload(name) ?? openMemoryDownload(name);
    await writeBackup(sink, password, source, progressReporter(dispatch), controller.signal);

    return null;
  } catch (err) {
    sink?.abort();

    return controller.signal.aborted ? { key: 'backup.stopped' } : errorMessage(err);
  } finally {
    backupRun.controller = null;
    release();
    dispatch(backupEnded());
    await dispatch(goOnline());
  }
};
