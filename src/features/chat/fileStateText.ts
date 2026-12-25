import { type FileMessage, FileStatus, MessageAuthor } from '../../core/chat/types.ts';
import type { Translate } from '../../core/i18n/types.ts';
import { fileErrorText } from './fileErrorText.ts';

// What is said of a file that isn't simply here: that it still comes from a backup (`restoring`, see
// useRestoringText), is being made smaller, waits, is on its way or failed; null when there is nothing to say.
export const fileStateText = (t: Translate, file: FileMessage, restoring: string | null): string | null => {
  // `transferred` counts what travels: the zipped bytes when it was sent zipped.
  const total = file.packed ?? file.size;
  const percent = total ? Math.round((file.transferred / total) * 100) : 100;
  const mine = file.from === MessageAuthor.Me;

  if (restoring !== null) {
    return restoring;
  }

  if (file.making !== undefined) {
    return t(mine ? 'file.makingSmaller' : 'file.gettingReady', { percent: file.making });
  }

  if (file.queued) {
    return t('file.turn');
  }

  switch (file.status) {
    case FileStatus.Transferring:
      return t(mine ? 'file.sending' : 'file.receiving', { percent });
    case FileStatus.Waiting:
      return t(file.tried ? 'file.again' : 'file.waiting');
    case FileStatus.Failed:
      return fileErrorText(t, file.error);
    default:
      return null;
  }
};
