import { SQLITE_OPEN_TRIES, SQLITE_RETRY_MS } from './config.ts';

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Deletes everything in the browser's private file storage (only the app's saved data is there). A worker that was
// just stopped may hold its files a moment longer, so it is tried a few times. No file storage: nothing to delete.
export const wipeFiles = async () => {
  let root: FileSystemDirectoryHandle;

  try {
    root = await navigator.storage.getDirectory();
  } catch {
    return;
  }

  for (let attempt = 1; ; attempt += 1) {
    try {
      const names: string[] = [];

      for await (const name of (root as unknown as { keys: () => AsyncIterable<string> }).keys()) {
        names.push(name);
      }

      for (const name of names) {
        await root.removeEntry(name, { recursive: true });
      }

      return;
    } catch (err) {
      if (attempt >= SQLITE_OPEN_TRIES) {
        throw err;
      }

      await wait(SQLITE_RETRY_MS);
    }
  }
};
