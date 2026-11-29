import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import { kv } from '../storage/kv.ts';

// Saves which languages are downloaded to this device.
export const saveLanguages = async (codes: string[]): Promise<void> => {
  await kv.set(STORAGE_KEYS.languages, codes);
};
