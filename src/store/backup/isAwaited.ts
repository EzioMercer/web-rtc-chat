import type { BackupState } from './types.ts';

// Whether the content of file `id` in `chat` is still to come from a backup (see restores): it can't be shown, opened
// or forwarded yet.
export const isAwaited = (backup: BackupState, chat: string, id: string): boolean => (
  backup.awaited[chat]?.[id] ?? false
);
