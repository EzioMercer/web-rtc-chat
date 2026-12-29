import { isChromium } from '../../utils/isChromium.ts';
import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { FILE_CHUNK } from '../history/config.ts';
import type { Pieces } from '../history/types.ts';

type Given = { pieces: Pieces; type: string };

// What has an address now, by the random end of it.
const given = new Map<string, Given>();

// The service worker asks every tab of the app for a file by its address: the one that gave it answers with what it is,
// then sends each piece asked for (null: it couldn't be read, or its address was taken back).
const hear = ({ data, ports: [port] }: MessageEvent<{ file?: string } | null>) => {
  const id = data?.file ?? '';
  const file = given.get(id);

  if (!file || !port) {
    return;
  }

  const read = async (n: number) => {
    const bytes = given.has(id) ? await file.pieces.read(n).catch(() => null) : null;

    port.postMessage(bytes, bytes ? [bytes.buffer] : []);
  };

  port.onmessage = ({ data: n }: MessageEvent<number>) => void read(n);
  port.postMessage({ size: file.pieces.size, type: file.type, piece: FILE_CHUNK });
};

// An address a player (or a tab) reads a video or sound from as it needs it, through the service worker (public/sw.js),
// so a big one is never whole in memory; `free` takes it back. `type` is what playableType gave. Null where that isn't
// possible: no worker has this page (the first moments, a full reload), or the browser could keep what it reads on the
// disk, unencrypted: Firefox does, in a temporary file, and Safari gives its player a folder for it. Chromium keeps it
// in memory only.
export const giveAddress = (pieces: Pieces, type: string): { url: string; free: () => void } | null => {
  if (!isChromium() || !navigator.serviceWorker?.controller) {
    return null;
  }

  const id = bytesToB64(randomBytes(16));

  // The same listener again is no second one.
  navigator.serviceWorker.addEventListener('message', hear);
  given.set(id, { pieces, type });

  return { url: `${import.meta.env.BASE_URL}saved-file/${id}`, free: () => given.delete(id) };
};
