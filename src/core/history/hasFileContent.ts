import { fileStore } from '../storage/fileStore.ts';
import { fileIndex } from './fileIndex.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { memoryFiles } from './memoryFiles.ts';

// Whether this device has a file's whole content, without reading it.
export const hasFileContent = async (chat: string, id: string): Promise<boolean> => {
  if (memoryFiles.has(memoryFileKey(chat, id))) {
    return true;
  }

  const row = fileIndex.of(chat, id);

  return row !== undefined
    && await fileStore.have({ blob: row.id, size: row.size, count: row.count }) >= row.count;
};
