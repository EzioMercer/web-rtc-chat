import type { ByteSink } from './ByteSink.ts';
import { openMemoryDownload } from './openMemoryDownload.ts';
import { openStreamDownload } from './openStreamDownload.ts';

// A download named `name`, to be written piece by piece: straight to disk where the browser can, else built in memory.
export const openDownload = async (name: string, size?: number): Promise<ByteSink> => (
  await openStreamDownload(name, size) ?? openMemoryDownload(name)
);
