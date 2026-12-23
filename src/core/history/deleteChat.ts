import { data } from '../storage/data.ts';
import { fileStore } from '../storage/fileStore.ts';
import { ChangeType } from '../storage/engineTypes.ts';
import { detachFiles } from './detachFiles.ts';
import { fileIndex } from './fileIndex.ts';
import { historySaver } from './historySaver.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { memoryFiles } from './memoryFiles.ts';
import { memoryFileKey } from './memoryFileKey.ts';

// Deletes `chat`'s saved messages and files, after the writes asked for before.
export const deleteChat = (chat: string): Promise<void> => {
  const prefix = memoryFileKey(chat, '');

  historySaver.cancel(chat);
  [...memoryFiles.keys()].filter(key => key.startsWith(prefix)).forEach(key => memoryFiles.delete(key));

  return historySaver.run(async () => {
    historySaver.forget(chat);

    if (!isSaving() || !historyState.loaded) {
      return;
    }

    const files = detachFiles(chat, fileIndex.filesOf(chat));

    await data.write([{ type: ChangeType.DeleteChat, chat }, ...files.changes]);
    await fileStore.remove(files.freed);
  });
};
