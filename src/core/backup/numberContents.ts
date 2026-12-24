import type { FileMessage } from '../chat/types.ts';
import { isCompressible } from '../compression/isCompressible.ts';
import { fingerprints } from '../history/fingerprints.ts';
import { memoryFileKey } from '../history/memoryFileKey.ts';
import type { HeldFile } from './snapshotContents.ts';
import type { BackupContent } from './types.ts';

// A content to write into a backup, and whether zipping it may help.
export type CollectedContent = BackupContent & Pick<HeldFile, 'read'> & { zip: boolean };

// Numbers the contents that messages of a backup use, each once, as the messages are read.
export const numberContents = (held: Map<string, HeldFile>) => {
  const found = new Map<HeldFile, { id: number; zip: boolean; at: number }>();

  return {
    // The number of a file message's content; undefined when this device doesn't have it.
    of: (chat: string, message: FileMessage): number | undefined => {
      const file = held.get(memoryFileKey(chat, message.id));

      if (file?.size !== message.size) {
        return undefined;
      }

      const before = found.get(file);
      const entry = {
        id: before?.id ?? found.size,
        zip: (before?.zip ?? false) || isCompressible(new File([], message.name, { type: message.mime })),
        at: Math.max(before?.at ?? 0, message.at),
      };

      found.set(file, entry);

      return entry.id;
    },
    // All of them in the order they are written: the newest messages' first, as a restore brings them back in it.
    list: (): Promise<CollectedContent[]> => Promise.all([...found]
      .toSorted(([, a], [, b]) => b.at - a.at)
      .map(async ([file, { id, zip }]) => ({
        id,
        size: file.size,
        hash: file.hash ?? await fingerprints.of(file.memory as Blob),
        zip,
        read: file.read,
      }))),
  };
};
