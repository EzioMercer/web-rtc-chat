import { openFileUrl } from '../../core/history/openFileUrl.ts';
import type { FileMessage } from '../../core/chat/types.ts';
import { downloadFile } from './downloadFile.ts';
import { viewableType } from './viewableType.ts';

// How often an opened file's tab is checked: the file is let go of once the tab is closed.
const CLOSED_CHECK_MS = 5000;

// Opens a file in a new tab when the browser shows its type by itself (see viewableType); anything else is downloaded.
// The tab opens at once, while the tap still counts (browsers block one opened later), and gets the file once it is
// read (decrypting a saved one takes a moment; a big video is read as it is played, see openFileUrl).
export const openFile = (chat: string, file: FileMessage) => {
  const type = viewableType(file.mime);
  const tab = type ? window.open('', '_blank') : null;

  if (!type || !tab) {
    downloadFile(chat, file).catch((err: unknown) => console.warn('The file could not be downloaded', err));

    return;
  }

  openFileUrl(chat, { ...file, mime: type })
    .then(({ url, free }) => {
      const timer = window.setInterval(() => {
        if (tab.closed) {
          window.clearInterval(timer);
          free();
        }
      }, CLOSED_CHECK_MS);

      tab.location.href = url;
    })
    .catch((err: unknown) => {
      console.warn('The file could not be opened', err);
      tab.close();
    });
};
