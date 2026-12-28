import { describe, expect, it, vi } from 'vitest';
import { blobPieces } from '../../src/core/history/blobPieces.ts';
import { FILE_CHUNK } from '../../src/core/history/config.ts';
import {
  FILE_BUFFER_HIGH,
  FILE_CHUNK_SIZE,
  FILE_DONE,
  FILE_GO,
} from '../../src/core/webrtc/config.ts';
import { sendFile } from '../../src/core/webrtc/sendFile.ts';

// The part of a data channel a sender uses, on one side only: `sent` is what went over it.
const fakeChannel = () => {
  const target = new EventTarget();
  const sent: (string | Uint8Array)[] = [];
  const channel = Object.assign(target, {
    readyState: 'open',
    bufferedAmount: 0,
    bufferedAmountLowThreshold: 0,
    binaryType: 'blob',
    onmessage: null as ((e: { data: unknown }) => void) | null,
    onopen: null as (() => void) | null,
    onclose: null as (() => void) | null,
    send: (data: string | Uint8Array) => {
      // As the browser does: the bytes are taken at once.
      sent.push(typeof data === 'string' ? data : new Uint8Array(data));
    },
    close: () => {
      channel.readyState = 'closed';
      channel.onclose?.();
    },
  });

  return { channel, sent };
};

const FILE_BYTES = FILE_CHUNK * 2 + FILE_CHUNK_SIZE + 5;

const setup = (shouldStop: () => string | null = () => null) => {
  const { channel, sent } = fakeChannel();
  const bytes = new Uint8Array(FILE_BYTES).map((_, i) => i % 251);
  const onProgress = vi.fn();
  const done = sendFile(
    { createDataChannel: () => channel } as unknown as RTCPeerConnection,
    'f1',
    blobPieces(new Blob([bytes])),
    { zipped: false, onProgress, shouldStop, hash: 'h' },
  );

  channel.onopen?.();

  return { channel, sent, bytes, onProgress, done, chunks: () => sent.slice(1) as Uint8Array[] };
};

describe('sendFile', () => {
  it('sends the file in 16 KB chunks, in order, after "go"', async () => {
    const { channel, sent, bytes, onProgress, done, chunks } = setup();

    await Promise.resolve();
    expect(sent).toEqual([JSON.stringify({ id: 'f1', hash: 'h' })]);

    channel.onmessage?.({ data: FILE_GO });
    await vi.waitFor(() => expect(onProgress).toHaveBeenLastCalledWith(FILE_BYTES));

    const sizes = chunks().map(chunk => chunk.length);

    expect(sizes.slice(0, -1).every(size => size === FILE_CHUNK_SIZE)).toBe(true);
    expect(sizes.at(-1)).toBe(5);
    expect(Buffer.concat(chunks()).equals(Buffer.from(bytes))).toBe(true);

    channel.onmessage?.({ data: FILE_DONE });
    await done;
  });

  it('waits while the send buffer is full, holding one piece of the file', async () => {
    const { channel, onProgress, done, chunks } = setup();
    const reads = vi.spyOn(Blob.prototype, 'arrayBuffer');

    channel.bufferedAmount = FILE_BUFFER_HIGH + 1;
    channel.onmessage?.({ data: FILE_GO });
    await vi.waitFor(() => expect(reads).toHaveBeenCalledOnce());
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(chunks()).toHaveLength(0);
    expect(reads).toHaveBeenCalledOnce();

    channel.bufferedAmount = 0;
    channel.dispatchEvent(new Event('bufferedamountlow'));
    await vi.waitFor(() => expect(onProgress).toHaveBeenLastCalledWith(FILE_BYTES));
    channel.onmessage?.({ data: FILE_DONE });
    await done;
    reads.mockRestore();
  });

  it('stops between two chunks when told to', async () => {
    let sentBefore = 0;
    const { channel, done, chunks } = setup(() => {
      sentBefore += 1;

      return sentBefore > 3 ? 'Deleted.' : null;
    });

    channel.onmessage?.({ data: FILE_GO });
    await expect(done).rejects.toThrow('Deleted.');
    expect(chunks()).toHaveLength(3);
  });
});
