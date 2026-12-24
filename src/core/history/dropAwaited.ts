import { data } from '../storage/data.ts';
import { contentArrivals, type FileRef } from './contentArrivals.ts';
import { detachFiles } from './detachFiles.ts';
import { fileIndex } from './fileIndex.ts';
import { fileWrites } from './fileWrites.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';

// Content still to come that never will (the backup says it didn't have it): its messages no longer wait for it.
// Resolves with them.
export const dropAwaited = (blob: string): Promise<FileRef[]> => fileWrites(async () => {
  const files = fileIndex.toCome(blob) ? fileIndex.usersOf(blob) : [];
  const changes = [...new Set(files.map(({ chat }) => chat))].flatMap(chat => (
    detachFiles(chat, files.filter(file => file.chat === chat).map(({ id }) => id)).changes
  ));

  if (changes.length && isSaving() && historyState.loaded) {
    await data.write(changes);
  }

  contentArrivals.tell(files);

  return files;
});
