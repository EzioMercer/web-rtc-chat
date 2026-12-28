import { StorePlace } from './StorePlace.ts';

// Where a new identity's data can be saved: the browser's private file storage, or IndexedDB where it gives none
// (private windows of Safari and Firefox).
export const findPlace = async (): Promise<StorePlace> => {
  try {
    await navigator.storage.getDirectory();

    return StorePlace.Files;
  } catch {
    return StorePlace.IndexedDb;
  }
};
