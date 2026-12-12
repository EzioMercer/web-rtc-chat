import type { FileStart } from './types.ts';

// A file's fingerprint: SHA-256 in hex.
const FINGERPRINT = /^[0-9a-f]{64}$/;

// Validates the first message of a file channel (see FileStart); its id is checked where it is turned into ours.
export const parseFileStart = (data: unknown): FileStart | null => {
  if (typeof data !== 'string') {
    return null;
  }

  try {
    const start = JSON.parse(data) as Partial<FileStart> | null;
    const valid = typeof start === 'object' && start !== null
      && typeof start.id === 'string'
      // Zipped: how many bytes come (without it the data couldn't be read, so the file is refused).
      && (start.packed === undefined || (Number.isSafeInteger(start.packed) && start.packed > 0))
      // Required: the bytes wait for our answer to it.
      && typeof start.hash === 'string' && FINGERPRINT.test(start.hash);

    if (!valid) {
      return null;
    }

    const { id, packed, hash } = start as FileStart;

    return { id, ...(packed ? { packed } : {}), hash };
  } catch {
    return null;
  }
};
