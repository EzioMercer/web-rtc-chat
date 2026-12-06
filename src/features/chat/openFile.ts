import { loadFileBlob } from '../../core/history/loadFileBlob.ts';
import type { FileMessage } from '../../store/chat/types.ts';
import { downloadFile } from './downloadFile.ts';
import { viewableType } from './viewableType.ts';

// How often an opened file's tab is checked: its address is freed once the tab is closed.
const CLOSED_CHECK_MS = 5000;

// Opens a file in a new tab when the browser shows its type by itself (see viewableType); anything else is downloaded.
// The tab opens at once, while the tap still counts (browsers block one opened later), and gets the file once it is
// read (decrypting a saved one takes a moment).
export const openFile = (chat: string, file: FileMessage) => {
  const type = viewableType(file.mime);
  const tab = type ? window.open('', '_blank') : null;

  if (!type || !tab) {
    downloadFile(chat, file).catch((err: unknown) => console.warn('The file could not be downloaded', err));

    return;
  }

  loadFileBlob(chat, file)
    .then((blob) => {
      const url = URL.createObjectURL(new Blob([blob], { type }));
      const timer = window.setInterval(() => {
        if (tab.closed) {
          window.clearInterval(timer);
          URL.revokeObjectURL(url);
        }
      }, CLOSED_CHECK_MS);

      tab.location.href = url;
    })
    .catch((err: unknown) => {
      console.warn('The file could not be opened', err);
      tab.close();
    });
};
