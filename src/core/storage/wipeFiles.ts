import { whileHeld } from './whileHeld.ts';

// Deletes everything in the browser's private file storage (only the app's saved data is there), also what a worker
// that was just stopped still holds (see whileHeld). No file storage: nothing to delete.
export const wipeFiles = async () => {
  let root: FileSystemDirectoryHandle;

  try {
    root = await navigator.storage.getDirectory();
  } catch {
    return;
  }

  await whileHeld(async () => {
    const names: string[] = [];

    for await (const name of (root as unknown as { keys: () => AsyncIterable<string> }).keys()) {
      names.push(name);
    }

    for (const name of names) {
      await root.removeEntry(name, { recursive: true });
    }
  });
};
