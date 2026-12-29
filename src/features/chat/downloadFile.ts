import type { FileMessage } from '../../core/chat/types.ts';
import { openDownload } from '../../core/download/openDownload.ts';
import { FILE_CHUNK } from '../../core/history/config.ts';
import { isReadWhole } from '../../core/history/isReadWhole.ts';
import { loadFileBlob } from '../../core/history/loadFileBlob.ts';
import { openContent } from '../../core/history/openContent.ts';
import { saveFile } from '../../utils/saveFile.ts';

// Saves a file from a chat to the device under its name, whatever type the sender said it has. A big saved one goes
// there piece by piece, so it is never whole in memory (see openDownload).
export const downloadFile = async (chat: string, file: FileMessage) => {
  if (isReadWhole(chat, file)) {
    saveFile(file.name, [await loadFileBlob(chat, file)]);

    return;
  }

  const content = await openContent(chat, file);
  const download = await openDownload(file.name, content.size);

  try {
    for (let n = 0; n * FILE_CHUNK < content.size; n += 1) {
      await download.write(await content.read(n));
    }

    await download.close();
  } catch (err) {
    download.abort();

    throw err;
  }
};
