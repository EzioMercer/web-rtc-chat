import { saveFile } from '../../utils/saveFile.ts';
import type { ByteSink } from './ByteSink.ts';

// A download built in memory and handed to the browser at the end: for browsers without the streaming service
// worker. A very big backup may not fit.
export const openMemoryDownload = (name: string): ByteSink => {
  let parts: Uint8Array<ArrayBuffer>[] = [];

  return {
    write: async (bytes) => {
      parts.push(bytes);
    },
    close: async () => {
      saveFile(name, parts);
      parts = [];
    },
    abort: () => {
      parts = [];
    },
  };
};
