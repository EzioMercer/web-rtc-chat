import { WHOLE_MAX_BYTES } from './config.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { memoryFiles } from './memoryFiles.ts';

// Whether a file is played and downloaded as one Blob: it is small, or in this session's memory anyway (the user's own
// on the disk too). A big saved one is read piece by piece instead, where the browser can.
export const isReadWhole = (chat: string, { id, size }: { id: string; size: number }): boolean => (
  size <= WHOLE_MAX_BYTES || memoryFiles.has(memoryFileKey(chat, id))
);
