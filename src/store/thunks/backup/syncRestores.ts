import { fileIndex } from '../../../core/history/fileIndex.ts';
import { restores } from '../../../core/history/restores.ts';
import { restoresChanged } from '../../backup/backupSlice.ts';
import type { BackupState } from '../../backup/types.ts';
import type { AppThunk } from '../../store.ts';

// Shows which files are still to come from backups restored here (see restores).
export const syncRestores = (): AppThunk => (dispatch) => {
  const awaited: BackupState['awaited'] = {};

  const missing = [...restores.all()].map(([id, { at, contents }]) => {
    let files = 0;
    let bytes = 0;

    new Set(contents.map(([, blob]) => blob)).forEach((blob) => {
      bytes += fileIndex.toCome(blob)?.size ?? 0;
      fileIndex.usersOf(blob).forEach((file) => {
        files += 1;
        awaited[file.chat] ??= {};
        awaited[file.chat][file.id] = true;
      });
    });

    return { id, at, files, bytes };
  });

  dispatch(restoresChanged({ missing, awaited }));
};
