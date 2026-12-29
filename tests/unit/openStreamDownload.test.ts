import { afterEach, expect, it, vi } from 'vitest';
import { openStreamDownload } from '../../src/core/download/openStreamDownload.ts';

afterEach(() => vi.unstubAllGlobals());

// A service worker that takes the download and asks for one piece, then for no more: as when the download is paused.
const standStill = () => {
  const postMessage = (_message: unknown, [port]: MessagePort[]) => {
    port.postMessage({ ready: true });
    port.postMessage({ pull: true });
  };

  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve({ active: { postMessage } }) } });
  vi.stubGlobal('window', { setTimeout: (run: () => void, ms: number) => Number(setTimeout(run, ms).unref()) });
  vi.stubGlobal('document', { createElement: () => ({ remove: () => undefined }), body: { append: () => undefined } });
};

it('a piece that waits for a download that stands still ends when the backup is stopped', async () => {
  standStill();

  const sink = await openStreamDownload('b.p2pchat');

  await sink?.write(new Uint8Array(3));

  const waiting = sink?.write(new Uint8Array(3));

  sink?.abort();
  await expect(waiting).rejects.toMatchObject({ text: { key: 'errors.downloadCancelled' } });
});
