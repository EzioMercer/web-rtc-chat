import { hasContent } from '../chat/hasContent.ts';
import { type ChatState, FileStatus } from '../chat/types.ts';
import { fileIndex } from './fileIndex.ts';
import { loadFileBlob } from './loadFileBlob.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { memoryFiles } from './memoryFiles.ts';

// Reads every saved file of these chats into memory, before the saved copies are deleted (going temporary): those
// that arrived or went out, and ours still to be sent (saved when chosen; one that is missing stays missing).
// Those still to come from a backup aren't here to read (see keepAwaited), nor ours whose smaller copy is being made.
export const keepFilesInMemory = async (chats: ChatState) => {
  for (const [chat, { messages }] of Object.entries(chats)) {
    for (const message of messages) {
      const key = memoryFileKey(chat, message.id);

      if (!hasContent(message) || memoryFiles.has(key) || fileIndex.isAwaited(chat, message.id)) {
        continue;
      }

      if (message.status === FileStatus.Done) {
        memoryFiles.set(key, await loadFileBlob(chat, message));
      } else {
        const blob = await loadFileBlob(chat, message).catch(() => null);

        if (blob) {
          memoryFiles.set(key, blob);
        }
      }
    }
  }
};
