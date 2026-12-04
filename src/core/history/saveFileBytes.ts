import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { sealBytes } from '../crypto/sealBytes.ts';
import { vault } from '../identity/vault.ts';
import { data } from '../storage/data.ts';
import { type BlobRow, ChangeType } from '../storage/engineTypes.ts';
import { FILE_CHUNK } from './config.ts';
import { detachFiles } from './detachFiles.ts';
import { fileIndex } from './fileIndex.ts';
import { filePieceContext } from './filePieceContext.ts';
import { fileWrites } from './fileWrites.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { memoryFileKey } from './memoryFileKey.ts';

// Pieces written per transaction: big enough to be quick, small enough not to hold much memory.
const CHUNKS_PER_WRITE = 4;

// The pieces go first, under a new random id, and then the row that names them and ties them to the message: a tab
// closed before that leaves pieces no row names, removed at the next unlock (see loadHistory).
const write = async (chat: string, id: string, file: Blob) => {
  const blob = bytesToB64(randomBytes(12));
  const count = Math.ceil(file.size / FILE_CHUNK);

  for (let first = 0; first < count; first += CHUNKS_PER_WRITE) {
    const key = vault.vaultKey;

    if (!key || !isSaving()) {
      return;
    }

    const pieces: Uint8Array<ArrayBuffer>[] = [];

    for (let n = first; n < Math.min(count, first + CHUNKS_PER_WRITE); n += 1) {
      const bytes = await file.slice(n * FILE_CHUNK, (n + 1) * FILE_CHUNK).arrayBuffer();

      pieces.push(await sealBytes(key, bytes, filePieceContext(blob, n, count)));
    }

    await data.putPieces(blob, first, pieces);
  }

  const row: BlobRow = { id: blob, size: file.size, count };
  // Saved again (a file chosen again under the same message): the old content goes.
  const old = detachFiles(chat, [id]);

  await data.write([
    ...old.changes,
    { type: ChangeType.PutBlob, blob: row },
    { type: ChangeType.Attach, attachment: { chat, message: id, blob } },
  ]);
  fileIndex.blobs.set(blob, row);
  fileIndex.byMessage.set(memoryFileKey(chat, id), blob);

  if (old.freed.length) {
    await data.deletePieces(old.freed);
  }
};

// Saves a file's content, encrypted piece by piece, one file at a time. Resolves when it is written.
export const saveFileBytes = (chat: string, id: string, file: Blob): Promise<void> => {
  if (!isSaving() || !historyState.loaded) {
    return Promise.resolve();
  }

  return fileWrites(() => write(chat, id, file));
};
