import type { PlainKey } from '../../core/i18n/types.ts';
// A backup being made or restored, for the progress screen. Counts are bytes of work (see backupWork) or of the
// file read.
export type BackupState = {
  running: boolean;
  title: PlainKey;
  done: number;
  total: number;
  startedAt: number;
};
