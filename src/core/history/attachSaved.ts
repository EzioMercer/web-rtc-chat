import { attachContent } from './attachContent.ts';
import { fileWrites } from './fileWrites.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { fileIndex } from './fileIndex.ts';

// Points a message to the content this device already has with this fingerprint and size (a file that came again):
// resolves false if there is none (any more), and then nothing changed.
export const attachSaved = (chat: string, id: string, hash: string, size: number): Promise<boolean> => fileWrites(
  async () => {
    const row = isSaving() && historyState.loaded ? fileIndex.find(hash, size) : undefined;

    if (!row) {
      return false;
    }

    await attachContent(chat, id, row, false);

    return true;
  },
);
