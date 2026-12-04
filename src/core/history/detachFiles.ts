import { type Change, ChangeType } from '../storage/engineTypes.ts';
import { fileIndex } from './fileIndex.ts';
import { memoryFileKey } from './memoryFileKey.ts';

// The changes that take saved content away from these messages of `chat`, and the content no message uses any more
// (its row is deleted with them; `freed` lists those whose pieces go once that is written).
export const detachFiles = (chat: string, ids: string[]): { changes: Change[]; freed: string[] } => {
  const changes: Change[] = [];
  const touched = new Set<string>();

  ids.forEach((id) => {
    const key = memoryFileKey(chat, id);
    const blob = fileIndex.byMessage.get(key);

    if (blob !== undefined) {
      fileIndex.byMessage.delete(key);
      touched.add(blob);
      changes.push({ type: ChangeType.Detach, chat, message: id });
    }
  });

  const used = new Set(fileIndex.byMessage.values());
  const freed = [...touched].filter(blob => !used.has(blob));

  freed.forEach((blob) => {
    fileIndex.blobs.delete(blob);
    changes.push({ type: ChangeType.DeleteBlob, id: blob });
  });

  return { changes, freed };
};
