import { playableType } from '../media/playableType.ts';
import { giveAddress } from '../worker/giveAddress.ts';
import { isReadWhole } from './isReadWhole.ts';
import { loadFileBlob } from './loadFileBlob.ts';
import { openContent } from './openContent.ts';

export type FileUrl = {
  url: string;
  // Lets go of the file; the address is no use any more.
  free: () => void;
};

// An address to show, play or open a file with, as a `mime`. A big saved video or sound is read as it is played, where
// the browser can (see giveAddress); anything else is read whole first (a picture is drawn from all of it anyway).
// Throws `file.missing` when it isn't whole on this device.
export const openFileUrl = async (
  chat: string,
  file: { id: string; size: number; mime: string },
): Promise<FileUrl> => {
  const type = playableType(file.mime);

  if (type && !isReadWhole(chat, file)) {
    const address = giveAddress(await openContent(chat, file), type);

    if (address) {
      return address;
    }
  }

  const url = URL.createObjectURL(new Blob([await loadFileBlob(chat, file)], { type: file.mime }));

  return { url, free: () => URL.revokeObjectURL(url) };
};
