import { data } from '../storage/data.ts';
import { ChangeType } from '../storage/engineTypes.ts';
import { detachFiles } from './detachFiles.ts';
import { fileIndex } from './fileIndex.ts';
import { historySaver } from './historySaver.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { memoryFiles } from './memoryFiles.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { removeContent } from './removeContent.ts';

// Deletes `chat`'s saved messages and files, after the writes asked for before.
export const deleteChat = (chat: string): Promise<void> => {
  const prefix = memoryFileKey(chat, '');

  historySaver.cancel(chat);
  [...memoryFiles.keys()].filter(key => key.startsWith(prefix)).forEach(key => memoryFiles.delete(key));

  return historySaver.run(async () => {
    historySaver.forget(chat);

    // Also where nothing is saved: files still to come from a backup (see restores) aren't wanted any more.
    const files = detachFiles(chat, fileIndex.filesOf(chat));

    if (!isSaving() || !historyState.loaded) {
      return;
    }

    await data.write([{ type: ChangeType.DeleteChat, chat }, ...files.changes]);
    await removeContent(files.freed);
  });
};
