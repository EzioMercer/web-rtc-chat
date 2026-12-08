import type { MediaNote } from '../chat/types.ts';
import {
  FILE_BUFFER_HIGH,
  FILE_BUFFER_LOW,
  FILE_CHUNK_SIZE,
  FILE_DONE,
  FILE_GO,
  FILE_HAVE,
  FILE_LABEL,
} from './config.ts';
import type { FileMeta } from './types.ts';
import { trackFileChannel } from './trackFileChannel.ts';
import { waitForDrain } from './waitForDrain.ts';

type Options = {
  note?: MediaNote;
  // Text sent with it (see FileMeta).
  caption?: string;
  // The file zipped (see packFile): sent instead of the file.
  zipped?: Blob | null;
  onProgress: (sent: number) => void;
  // Checked before every chunk: a reason to stop sending (in words for the user), or null to go on.
  shouldStop: () => string | null;
  // How long it waited on our side since it was written (ms), so they place it among the messages by time.
  waited?: number;
  // The message it answers, as they know it (see FileMeta).
  replyTo?: string;
  // Its fingerprint (see FileMeta): it goes only once they say so.
  hash: string;
};

// Streams `file` (or its zipped form) over its own data channel, once the peer answers its first message. Resolves
// once they confirm they received everything, or that they have it already (nothing is sent then).
export const sendFile = (
  peer: RTCPeerConnection,
  id: string,
  file: File,
  { note, caption, zipped, onProgress, shouldStop, waited, replyTo, hash }: Options,
): Promise<void> => new Promise((resolve, reject) => {
  const channel = peer.createDataChannel(FILE_LABEL, { ordered: true });

  trackFileChannel(peer, channel);

  const data = zipped ?? file;
  const meta: FileMeta = {
    id,
    name: file.name,
    size: file.size,
    mime: file.type,
    ...(note ? { note } : {}),
    ...(caption === undefined ? {} : { caption }),
    ...(zipped ? { packed: zipped.size } : {}),
    ...(waited ? { waited } : {}),
    ...(replyTo === undefined ? {} : { replyTo }),
    hash,
  };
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
      channel.send(JSON.stringify(meta));
      await answered;

      // They have it, or the channel closed while it waited.
      if (confirmed || channel.readyState !== 'open') {
        return;
      }

      for (let offset = 0; offset < data.size; offset += FILE_CHUNK_SIZE) {
        if (channel.bufferedAmount > FILE_BUFFER_HIGH) {
          await waitForDrain(channel);
        }

        stopped = shouldStop();

        if (stopped) {
          channel.close();

          return;
        }

        channel.send(await data.slice(offset, offset + FILE_CHUNK_SIZE).arrayBuffer());
        onProgress(Math.min(offset + FILE_CHUNK_SIZE, data.size));
      }
    } catch (err) {
      reject(err);
      channel.close();
    }
  };
});
