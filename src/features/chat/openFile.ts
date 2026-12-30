import { openFileUrl } from '../../core/history/openFileUrl.ts';
import type { FileMessage } from '../../core/chat/types.ts';
import { playableType } from '../../core/media/playableType.ts';
import { playerFile } from '../player/playerFile.ts';
import { canPlay } from './canPlay.ts';
import { downloadFile } from './downloadFile.ts';
import { tabType } from './tabType.ts';
import { viewableType } from './viewableType.ts';

// How often an opened file's tab is checked: the file is let go of once the tab is closed.
const CLOSED_CHECK_MS = 5000;

const download = (chat: string, file: FileMessage) => {
  downloadFile(chat, file).catch((err: unknown) => console.warn('The file could not be downloaded', err));
};

const show = async (tab: Window, chat: string, file: FileMessage, type: string) => {
  const playable = playableType(type) !== null;
  const { url, free } = await openFileUrl(chat, { ...file, mime: playable ? tabType(type) : type });

  const timer = window.setInterval(() => {
    if (tab.closed) {
      window.clearInterval(timer);
      free();
    }
  }, CLOSED_CHECK_MS);

  if (playable && !await canPlay(url)) {
    tab.close();
    download(chat, file);
  } else if (playable) {
    const { playInTab } = await playerFile.load();

    await playInTab(tab, {
      name: file.name,
      url,
      sound: type.startsWith('audio/'),
      note: { chat, id: file.id, tab: true },
    });
  } else {
    tab.location.href = url;
  }
};

// Opens a file in a new tab when the browser shows its type by itself (see viewableType); anything else, and a video
// or sound it can't play, is downloaded. The tab opens at once, while the tap still counts (browsers block one opened
// later), and gets the file once it is read (decrypting a saved one takes a moment; a big video is read as it is
// played, see openFileUrl).
export const openFile = (chat: string, file: FileMessage) => {
  const type = viewableType(file.mime);
  const tab = type ? window.open('', '_blank') : null;

  if (!type || !tab) {
    download(chat, file);

    return;
  }

  show(tab, chat, file, type).catch((err: unknown) => {
    console.warn('The file could not be opened', err);
    tab.close();
  });
};
