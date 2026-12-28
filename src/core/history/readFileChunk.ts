import { fileStore } from '../storage/fileStore.ts';
import { blobPieces } from './blobPieces.ts';
import { fileIndex } from './fileIndex.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { memoryFiles } from './memoryFiles.ts';
import { AppError } from '../i18n/AppError.ts';

// Piece `n` (of FILE_CHUNK bytes) of a file: from memory, or decrypted from storage. Reading a big file this way
// never holds it whole. Throws if the piece is missing.
export const readFileChunk = async (chat: string, id: string, n: number): Promise<Uint8Array<ArrayBuffer>> => {
  const inMemory = memoryFiles.get(memoryFileKey(chat, id));

  if (inMemory) {
    return blobPieces(inMemory).read(n);
  }

  const row = fileIndex.of(chat, id);

  if (!row) {
    throw new AppError('file.missing');
  }

  return fileStore.read({ blob: row.id, size: row.size, count: row.count }, n);
};
