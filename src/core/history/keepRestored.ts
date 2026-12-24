import type { BlobRow } from '../storage/engineTypes.ts';
import { contentArrivals, type FileRef } from './contentArrivals.ts';
import { fileIndex } from './fileIndex.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { memoryFiles } from './memoryFiles.ts';

// Content of a backup restored into a temporary identity: it stays in memory, for each message waiting for it
// (`typeOf`: its file type, which decides how it is shown).
export const keepRestored = ({ hash, size }: BlobRow, content: Blob, typeOf: (file: FileRef) => string) => {
  const files = fileIndex.awaiting(hash, size).flatMap(blob => fileIndex.usersOf(blob));

  files.forEach((file) => {
    fileIndex.detach(file.chat, file.id);
    memoryFiles.set(memoryFileKey(file.chat, file.id), content.slice(0, content.size, typeOf(file)));
  });
  contentArrivals.tell(files);
};
