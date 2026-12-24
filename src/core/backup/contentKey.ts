import { fileIndex } from '../history/fileIndex.ts';
import { memoryFileKey } from '../history/memoryFileKey.ts';
import { memoryFiles } from '../history/memoryFiles.ts';

// What a file message's content is known by, so content used by several messages goes into a backup once: its
// saved content's id, or (only in memory) the message itself; undefined when it isn't on this device.
export const contentKey = (chat: string, id: string): string | undefined => {
  const row = fileIndex.of(chat, id);
  const key = memoryFileKey(chat, id);

  if (row) {
    return `b\n${row.id}`;
  }

  return memoryFiles.has(key) ? `m\n${key}` : undefined;
};
