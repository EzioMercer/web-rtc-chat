import { isAwaited } from '../store/backup/isAwaited.ts';
import { JobKind } from '../store/backup/JobKind.ts';
import { useAppSelector } from '../store/useAppSelector.ts';
import { useT } from './useT.ts';

// What a file whose content is still to come from a backup says: that it comes (while the restore runs), or how to
// bring it; null when it is here.
export const useRestoringText = (chat: string, id: string): string | null => {
  const t = useT();
  const awaited = useAppSelector(state => isAwaited(state.backup, chat, id));
  const coming = useAppSelector(state => state.backup.job?.kind === JobKind.Restoring);

  return awaited ? t(coming ? 'file.restoring' : 'file.notRestored') : null;
};
