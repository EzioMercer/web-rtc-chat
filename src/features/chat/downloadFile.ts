import { loadFileBlob } from '../../core/history/loadFileBlob.ts';
import type { FileMessage } from '../../store/chat/types.ts';

// How long the download's address is kept: the browser has read the file by then.
const KEEP_MS = 60_000;

// Saves a file to the device under its name. Its content goes as plain bytes, whatever type the sender named, so the
// browser only saves it, never shows it.
export const downloadFile = async (chat: string, file: FileMessage) => {
  const blob = await loadFileBlob(chat, file);
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/octet-stream' }));
  const link = document.createElement('a');

  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), KEEP_MS);
};
