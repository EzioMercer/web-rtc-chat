import { AppError } from '../i18n/AppError.ts';
import { fileIndex } from './fileIndex.ts';
import { hasFileContent } from './hasFileContent.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { memoryFiles } from './memoryFiles.ts';
import { readFileChunk } from './readFileChunk.ts';
import type { Pieces } from './types.ts';

// A message's file, to be read piece by piece from memory or storage, so a big one is never whole in memory. Throws
// `file.missing` when it isn't whole on this device.
export const openContent = async (chat: string, { id, size }: { id: string; size: number }): Promise<Pieces> => {
  const known = memoryFiles.get(memoryFileKey(chat, id)) ?? fileIndex.of(chat, id);

  if (known?.size !== size || !await hasFileContent(chat, id)) {
    throw new AppError('file.missing');
  }

  return { size, read: n => readFileChunk(chat, id, n) };
};
