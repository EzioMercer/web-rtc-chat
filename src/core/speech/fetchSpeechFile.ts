import { AppError } from '../i18n/AppError.ts';
import { SPEECH_WAIT_MS } from './config.ts';

type Options = {
  // How many bytes have come.
  onBytes?: (bytes: number) => void;
  signal?: AbortSignal;
  // More than this many bytes is not what was asked for.
  most: number;
};

// Downloads one file from Hugging Face (the only place the speech engine asks anything of). No cookies or referrer go
// with it. Given up when nothing comes for SPEECH_WAIT_MS.
export const fetchSpeechFile = async (url: string, { onBytes, signal, most }: Options): Promise<Blob> => {
  const quiet = new AbortController();
  let timer = 0;

  const wait = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => quiet.abort(), SPEECH_WAIT_MS);
  };

  try {
    wait();

    const response = await fetch(url, {
      signal: signal ? AbortSignal.any([signal, quiet.signal]) : quiet.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      // Kept by us, encrypted: not a second time by the browser. A list is asked for only when a new one is wanted.
      cache: 'no-store',
    });

    if (!response.ok || !response.body) {
      throw new Error(`${url}: ${response.status}`);
    }

    const reader = response.body.getReader();
    const pieces: Uint8Array<ArrayBuffer>[] = [];
    let bytes = 0;

    for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
      wait();
      pieces.push(piece.value);
      bytes += piece.value.length;

      if (bytes > most) {
        await reader.cancel();
        throw new Error(`${url}: too long`);
      }

      onBytes?.(bytes);
    }

    return new Blob(pieces);
  } catch (err) {
    signal?.throwIfAborted();
    console.warn('The speech engine\'s file could not be downloaded', err);

    throw new AppError(navigator.onLine ? 'speech.down' : 'speech.offline');
  } finally {
    window.clearTimeout(timer);
  }
};
