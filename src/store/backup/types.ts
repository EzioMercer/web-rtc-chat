import type { PlainKey, TextRef } from '../../core/i18n/types.ts';
import type { JobKind } from './JobKind.ts';

// What covers the app while it lasts: the text of a backup being restored, or the saved data moving (see
// moveSavedData). Counts are bytes.
export type BackupCover = {
  title: PlainKey;
  // The line under the progress.
  note: PlainKey;
  done: number;
  total: number;
  startedAt: number;
};

// A backup being made, or a restored one's files coming, while the app is used. Counts are bytes of work.
export type BackupJob = { kind: JobKind; done: number; total: number };

// How a job ended, for its notice: what went wrong, and how many files couldn't be read (making) or aren't here
// (restoring).
export type BackupResult = { kind: JobKind; error: TextRef | null; files: number };

// A backup restored here whose files aren't all here: its own id (see BackupInfo.id), when it was made, and what is
// still to come.
export type MissingFiles = { id: string; at: number; files: number; bytes: number };

export type BackupState = {
  cover: BackupCover | null;
  job: BackupJob | null;
  result: BackupResult | null;
  missing: MissingFiles[];
  // Chat -> the ids of its files that are still to come from a backup.
  awaited: Record<string, Record<string, true>>;
};
