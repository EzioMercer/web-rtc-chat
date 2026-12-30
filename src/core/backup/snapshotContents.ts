import { FILE_CHUNK } from '../history/config.ts';
import { fileIndex } from '../history/fileIndex.ts';
import { heldContent } from '../history/heldContent.ts';
import { memoryFileKey } from '../history/memoryFileKey.ts';
import { memoryFiles } from '../history/memoryFiles.ts';
import { fileStore } from '../storage/fileStore.ts';

// A file's content as it was when the backup began: `read` gives its piece `n` (of FILE_CHUNK bytes), also once its
// message is deleted (see heldContent). `hash`: its fingerprint, null when it is worked out only when needed.
export type HeldFile = {
  size: number;
  hash: string | null;
  // The id it is saved under.
  saved?: string;
  // In this session's memory only.
  memory?: Blob;
  read: (n: number) => Promise<Uint8Array<ArrayBuffer>>;
};

// The content of every file in `chats` right now, by memoryFileKey: the same object for messages that share one. Takes
// no time: nothing can change between the first and the last. Files still being restored have none (see
// fileIndex.of).
export const snapshotContents = (chats: string[]): Map<string, HeldFile> => {
  const byMessage = new Map<string, HeldFile>();
  const saved = new Map<string, HeldFile>();

  chats.forEach((chat) => {
    fileIndex.filesOf(chat).forEach((id) => {
      const row = fileIndex.of(chat, id);

      if (!row) {
        return;
      }

      const shape = { blob: row.id, size: row.size, count: row.count };
      const file = saved.get(row.id)
        ?? { size: row.size, hash: row.hash, saved: row.id, read: n => fileStore.read(shape, n) };

      saved.set(row.id, file);
      byMessage.set(memoryFileKey(chat, id), file);
    });

    const prefix = memoryFileKey(chat, '');

    // Kept only in memory: a temporary identity's files, and one not saved yet.
    memoryFiles.forEach((blob, key) => {
      if (key.startsWith(prefix) && !byMessage.has(key)) {
        byMessage.set(key, {
          size: blob.size,
          hash: null,
          memory: blob,
          read: async n => new Uint8Array(await blob.slice(n * FILE_CHUNK, (n + 1) * FILE_CHUNK).arrayBuffer()),
        });
      }
    });
  });
  heldContent.hold([...saved.keys()]);

  return byMessage;
};
