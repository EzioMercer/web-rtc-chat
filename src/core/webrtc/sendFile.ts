import { FILE_CHUNK } from '../history/config.ts';
import type { Pieces } from '../history/types.ts';
import {
  FILE_BUFFER_HIGH,
  FILE_BUFFER_LOW,
  FILE_CHUNK_SIZE,
  FILE_DONE,
  FILE_GO,
  FILE_HAVE,
  FILE_LABEL,
} from './config.ts';
import type { FileStart } from './types.ts';
import { trackFileChannel } from './trackFileChannel.ts';
import { waitForDrain } from './waitForDrain.ts';

type Options = {
  // What goes is the file zipped (see packFile).
  zipped: boolean;
  onProgress: (sent: number) => void;
  // Checked before every chunk: a reason to stop sending (in words for the user), or null to go on.
  shouldStop: () => string | null;
  // Its fingerprint (see FileStart): it goes only once they say so.
  hash: string;
};

// Streams the bytes of a file (`data`), already offered on the control channel (see FileOfferSignal), over its own data
// channel, once the peer answers its first message. It is read a piece at a time and cut into chunks (a read for each
// chunk costs more than sending it), so the memory never holds more of it than a piece and the send buffer. Resolves
// once they confirm they received everything, or that they have it already (nothing is sent then).
export const sendFile = (
  peer: RTCPeerConnection,
  id: string,
  data: Pieces,
  { zipped, onProgress, shouldStop, hash }: Options,
): Promise<void> => new Promise((resolve, reject) => {
  const channel = peer.createDataChannel(FILE_LABEL, { ordered: true });

  trackFileChannel(peer, channel);

  const start: FileStart = { id, ...(zipped ? { packed: data.size } : {}), hash };
  let confirmed = false;
  let stopped: string | null = null;

  let go: () => void = () => undefined;

  // The bytes wait for their answer.
  const answered = new Promise<void>((resolve) => {
    go = resolve;
  });

  channel.binaryType = 'arraybuffer';
  channel.bufferedAmountLowThreshold = FILE_BUFFER_LOW;

  channel.onmessage = (e) => {
    if (e.data === FILE_DONE || e.data === FILE_HAVE) {
      confirmed = true;
      resolve();
      channel.close();
    } else if (e.data === FILE_GO) {
      go();
    }
  };

  channel.onclose = () => {
    go();

    if (!confirmed) {
      reject(new Error(stopped ?? 'Transfer interrupted'));
    }
  };

  channel.onopen = async () => {
    try {
      channel.send(JSON.stringify(start));
      await answered;

      // They have it, or the channel closed while it waited.
      if (confirmed || channel.readyState !== 'open') {
        return;
      }

      for (let n = 0; n * FILE_CHUNK < data.size; n += 1) {
        const piece = await data.read(n);

        for (let at = 0; at < piece.length; at += FILE_CHUNK_SIZE) {
          if (channel.bufferedAmount > FILE_BUFFER_HIGH) {
            await waitForDrain(channel);
          }

          stopped = shouldStop();

          if (stopped) {
            channel.close();

            return;
          }

          const chunk = piece.subarray(at, at + FILE_CHUNK_SIZE);

          channel.send(chunk);
          onProgress(n * FILE_CHUNK + at + chunk.length);
        }
      }
    } catch (err) {
      reject(err);
      channel.close();
    }
  };
});
