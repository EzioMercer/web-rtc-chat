import { sealBytes } from '../crypto/sealBytes.ts';
import { unsealBytes } from '../crypto/unsealBytes.ts';
import { isCompressible } from '../compression/isCompressible.ts';
import { contentKey } from './contentKey.ts';
import type { ChatScan } from './scanChats.ts';
import { zipBytes } from './zipBytes.ts';

// Data used to time this device.
const TIMING_BYTES = 4 * 1024 * 1024;
// Reading and writing storage costs about as much again as the encryption measured.
const STORAGE_FACTOR = 3;

// A content of a chat's files (see contentKey): its size in the file (estimated, zipped where it zips) and its bytes
// of work, as backupWork counts them.
export type ContentSize = { size: number; work: number };

export type ChatSize = {
  // The text's size in the file (estimated, zipped where it zips) and its bytes of work.
  text: number;
  textWork: number;
  // Its files' content, once each: content several messages use is in the file once, in any chat.
  contents: Record<string, ContentSize>;
};

// Estimates for the backup dialog, from the chats read once (see scanChats): each chat's size in the file, how well
// text zips (`sample`: the start of their text), and how fast this device is (bytes of work per millisecond).
export const measureBackup = async (scans: Record<string, ChatScan>, sample: string) => {
  const zipped = sample.length ? (await zipBytes(new TextEncoder().encode(sample))).length : 0;
  const ratio = sample.length ? Math.min(1, zipped / sample.length) : 1;

  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const data = new Uint8Array(TIMING_BYTES);
  const started = performance.now();

  await unsealBytes(key, await sealBytes(key, data));
  await unsealBytes(key, await sealBytes(key, data));

  const speed = TIMING_BYTES / Math.max(1, (performance.now() - started) * STORAGE_FACTOR);
  const sizes: Record<string, ChatSize> = {};

  Object.entries(scans).forEach(([id, scan]) => {
    // Text-like files are zipped too (about as well as the chat text, as a guess); the rest go as they are.
    const contents = Object.fromEntries(scan.files.flatMap((file) => {
      const key = contentKey(id, file.id);
      const zips = isCompressible(new File([], file.name, { type: file.mime }));

      return key === undefined
        ? []
        : [[key, { size: zips ? Math.ceil(file.size * ratio) : file.size, work: file.size }] as const];
    }));

    sizes[id] = { text: Math.ceil(scan.text * ratio), textWork: scan.text, contents };
  });

  return { sizes, speed };
};
