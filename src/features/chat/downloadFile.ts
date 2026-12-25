import { loadFileBlob } from '../../core/history/loadFileBlob.ts';
import type { FileMessage } from '../../core/chat/types.ts';
import { saveFile } from '../../utils/saveFile.ts';

// Saves a file from a chat to the device under its name, whatever type the sender said it has.
export const downloadFile = async (chat: string, file: FileMessage) => {
  saveFile(file.name, [await loadFileBlob(chat, file)]);
};
