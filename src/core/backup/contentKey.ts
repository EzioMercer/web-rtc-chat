import { fileIndex } from '../history/fileIndex.ts';
import { memoryFileKey } from '../history/memoryFileKey.ts';

// What a file message's content is known by, so content used by several messages goes into a backup once: its
// saved content's id, or (only in memory) the message itself.
export const contentKey = (chat: string, id: string) => {
  const row = fileIndex.of(chat, id);

  return row === undefined ? `m\n${memoryFileKey(chat, id)}` : `b\n${row.id}`;
};
