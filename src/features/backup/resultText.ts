import type { Translate } from '../../core/i18n/types.ts';
import { JobKind } from '../../store/backup/JobKind.ts';
import type { BackupResult } from '../../store/backup/types.ts';

// How a backup made in the background ended, or a restore whose files didn't all come: the first words, and the rest.
export const resultText = (t: Translate, { kind, error, files }: BackupResult): { title: string; text: string } => {
  const making = kind === JobKind.Making;

  return {
    title: t(making ? (error ? 'backup.notMade' : 'backup.made') : 'restore.unfinished'),
    text: [
      ...(error ? [t(error)] : making ? [t('backup.saved')] : []),
      ...(files ? [t(making ? 'backup.filesLost' : 'restore.filesMissing', { count: files })] : []),
    ].join(' '),
  };
};
