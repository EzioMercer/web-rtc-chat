import type { PlainKey } from '../../core/i18n/types.ts';
// A backup being made or restored (or the saved data moving, see moveSavedData), for the progress screen. Counts are
// bytes of work (see backupWork) or of the file read.
export type BackupState = {
  running: boolean;
  title: PlainKey;
  // The line under the progress.
  note: PlainKey;
  done: number;
  total: number;
  startedAt: number;
};
