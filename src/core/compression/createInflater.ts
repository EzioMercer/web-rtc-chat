import { FORMAT } from './config.ts';

// Unzips data as it arrives and hands on each unzipped part as it comes out, so a big file is never held whole (see
// receiveFile). `end` resolves once everything was handed on, and rejects if the data wasn't zipped data or `onData`
// threw (a size check): unzipping then stops at once.
export const createInflater = (onData: (bytes: Uint8Array<ArrayBuffer>) => void) => {
  const stream = new DecompressionStream(FORMAT);
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();

  const reading = (async () => {
    try {
      for (;;) {
        const { done, value } = await reader.read();

        if (done) {
          return;
        }

        onData(value);
      }
    } catch (err) {
      // Stops the writing side too, so `end` doesn't wait for a reader that is gone.
      await reader.cancel(err).catch(() => undefined);
      throw err;
    }
  })();

  // Seen in `end`; nothing else waits on it when the transfer stops halfway.
  reading.catch(() => undefined);

  return {
    // In order: the stream queues them.
    push: (bytes: ArrayBuffer) => {
      writer.write(new Uint8Array(bytes)).catch(() => undefined);
    },
    end: async () => {
      await Promise.all([writer.close(), reading]);
    },
    abort: () => {
      writer.abort().catch(() => undefined);
    },
  };
};
