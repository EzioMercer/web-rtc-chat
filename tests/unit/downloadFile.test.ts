import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FileMessage } from '../../src/core/chat/types.ts';
import { openDownload } from '../../src/core/download/openDownload.ts';
import { FILE_CHUNK, WHOLE_MAX_BYTES } from '../../src/core/history/config.ts';
import { loadFileBlob } from '../../src/core/history/loadFileBlob.ts';
import { memoryFileKey } from '../../src/core/history/memoryFileKey.ts';
import { memoryFiles } from '../../src/core/history/memoryFiles.ts';
import { openContent } from '../../src/core/history/openContent.ts';
import { downloadFile } from '../../src/features/chat/downloadFile.ts';
import { saveFile } from '../../src/utils/saveFile.ts';
import { startWorker } from './helpers/startWorker.ts';

vi.mock('../../src/core/download/openDownload.ts');
vi.mock('../../src/core/history/loadFileBlob.ts');
vi.mock('../../src/core/history/openContent.ts');
vi.mock('../../src/utils/saveFile.ts');

const file = (size: number) => ({ id: 'f', name: 'film.mp4', mime: 'video/mp4', size }) as FileMessage;

const BIG = WHOLE_MAX_BYTES + FILE_CHUNK + 5;
const COUNT = Math.ceil(BIG / FILE_CHUNK);

// What was read, and how many pieces of it aren't written yet.
let read: number[] = [];
let waiting = 0;
let most = 0;
let broken = -1;

const sink = {
  write: vi.fn(async (bytes: Uint8Array<ArrayBuffer>) => {
    await new Promise(resolve => setTimeout(resolve, 1));
    waiting -= bytes.length;
  }),
  close: vi.fn(() => Promise.resolve()),
  abort: vi.fn(),
};

describe('downloading a file', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    memoryFiles.clear();
    [read, waiting, most, broken] = [[], 0, 0, -1];
    vi.mocked(loadFileBlob).mockResolvedValue(new Blob(['small']));
    vi.mocked(openDownload).mockResolvedValue(sink);
    vi.mocked(openContent).mockResolvedValue({
      size: BIG,
      read: async (n) => {
        if (n === broken) {
          throw new Error('gone');
        }

        const bytes = new Uint8Array(Math.min(FILE_CHUNK, BIG - n * FILE_CHUNK));

        read.push(n);
        waiting += bytes.length;
        most = Math.max(most, waiting);

        return bytes;
      },
    });
  });

  it('a big saved one goes to the disk piece by piece, one in memory at a time', async () => {
    await downloadFile('anna', file(BIG));

    expect(openDownload).toHaveBeenCalledWith('film.mp4', BIG);
    expect(read).toEqual(Array.from({ length: COUNT }, (_, n) => n));
    expect(most).toBe(FILE_CHUNK);
    expect(waiting).toBe(0);
    expect(sink.close).toHaveBeenCalledOnce();
    expect(loadFileBlob).not.toHaveBeenCalled();
  });

  it('one that breaks halfway is stopped, never left as if it were whole', async () => {
    broken = 3;

    await expect(downloadFile('anna', file(BIG))).rejects.toThrow('gone');
    expect(sink.abort).toHaveBeenCalledOnce();
    expect(sink.close).not.toHaveBeenCalled();
  });

  it('a small one, and one in memory anyway, is saved at once', async () => {
    await downloadFile('anna', file(WHOLE_MAX_BYTES));
    memoryFiles.set(memoryFileKey('anna', 'f'), new Blob(['big']));
    await downloadFile('anna', file(BIG));

    expect(saveFile).toHaveBeenCalledTimes(2);
    expect(openDownload).not.toHaveBeenCalled();
  });
});

describe('a download through the worker', () => {
  const download = async (name: string, size?: number) => {
    const worker = startWorker();
    const { port1, port2 } = new MessageChannel();
    let written = false;

    port1.onmessage = ({ data }) => {
      if (data.pull && !written) {
        written = true;
        port1.postMessage(new Uint8Array([1, 2, 3]).buffer);
        port1.postMessage('end');
      }
    };
    worker.tell({ id: 'd1', name, size }, [port2]);

    const answer = await worker.ask('/web-rtc-chat/download/d1');

    expect([...new Uint8Array(await answer!.arrayBuffer())]).toEqual([1, 2, 3]);
    port1.close();

    return answer!.headers;
  };

  it('keeps its name in any language, and says how big it is when that is known', async () => {
    const headers = await download('Отчёт (1)\'s "x".pdf', 3);

    expect(headers.get('Content-Length')).toBe('3');
    expect(headers.get('Content-Disposition')).toBe(
      'attachment; filename="_______1__s__x_.pdf"; '
      + 'filename*=UTF-8\'\'%D0%9E%D1%82%D1%87%D1%91%D1%82%20%281%29%27s%20%22x%22.pdf',
    );
  });

  it('comes also with a name of broken letters, and without a size', async () => {
    const headers = await download('a\ud800b.zip');

    expect(headers.get('Content-Length')).toBeNull();
    expect(headers.get('Content-Disposition')).toContain('filename*=UTF-8\'\'a%EF%BF%BDb.zip');
  });

  it('is never opened twice', async () => {
    expect((await startWorker().ask('/web-rtc-chat/download/d1'))?.status).toBe(404);
  });
});
