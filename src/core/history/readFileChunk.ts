import { fileStore } from '../storage/fileStore.ts';
import { FILE_CHUNK } from './config.ts';
import { fileIndex } from './fileIndex.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { memoryFiles } from './memoryFiles.ts';
import { AppError } from '../i18n/AppError.ts';

// Piece `n` (of FILE_CHUNK bytes) of a file: from memory, or decrypted from storage. Reading a big file this way
// never holds it whole. Throws if the piece is missing.
export const readFileChunk = async (chat: string, id: string, n: number): Promise<Uint8Array<ArrayBuffer>> => {
  const inMemory = memoryFiles.get(memoryFileKey(chat, id));

  if (inMemory) {
    return new Uint8Array(await inMemory.slice(n * FILE_CHUNK, (n + 1) * FILE_CHUNK).arrayBuffer());
  }

  const blob = fileIndex.byMessage.get(memoryFileKey(chat, id));
  const row = blob === undefined ? undefined : fileIndex.blobs.get(blob);

  if (!row) {
    throw new AppError('file.missing');
  }

  return fileStore.read({ blob: row.id, size: row.size, count: row.count }, n);
};
