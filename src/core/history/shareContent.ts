import { attachContent } from './attachContent.ts';
import { fileIndex } from './fileIndex.ts';
import { fileWrites } from './fileWrites.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { memoryFiles } from './memoryFiles.ts';

// Gives message `toId` in chat `to` the content of message `fromId` in chat `from` (a file forwarded), without a copy:
// it points to the same saved content (see saveFileBytes), or, when that isn't saved (a temporary identity, the manual
// connection), to the same file in this session's memory, which is then saved like a file just chosen (see
// persistence). Runs after the files being saved, so one that just came is found saved. Resolves false when the
// content is on neither.
export const shareContent = (from: string, fromId: string, to: string, toId: string): Promise<boolean> => fileWrites(
  async () => {
    const row = isSaving() && historyState.loaded ? fileIndex.of(from, fromId) : undefined;

    if (row) {
      await attachContent(to, toId, row, false);

      return true;
    }

    const blob = memoryFiles.get(memoryFileKey(from, fromId));

    if (blob) {
      memoryFiles.set(memoryFileKey(to, toId), blob);
    }

    return blob !== undefined;
  },
);
