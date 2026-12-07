import { type Change, ChangeType } from '../storage/engineTypes.ts';
import { fileIndex } from './fileIndex.ts';

// The changes that take saved content away from these messages of `chat`, and the content no message uses any more
// (its row is deleted with them; `freed` lists those whose pieces go once that is written).
export const detachFiles = (chat: string, ids: string[]): { changes: Change[]; freed: string[] } => {
  const changes: Change[] = [];
  const freed: string[] = [];

  ids.forEach((id) => {
    const detached = fileIndex.detach(chat, id);

    if (detached) {
      changes.push({ type: ChangeType.Detach, chat, message: id });

      if (detached.unused) {
        freed.push(detached.blob);
      }
    }
  });

  freed.forEach(blob => changes.push({ type: ChangeType.DeleteBlob, id: blob }));

  return { changes, freed };
};
