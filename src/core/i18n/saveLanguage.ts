import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import { kv } from '../storage/kv.ts';

// Saves the chosen language, or forgets it (null) to follow the device again.
export const saveLanguage = async (code: string | null): Promise<void> => {
  await (code === null ? kv.delete(STORAGE_KEYS.language) : kv.set(STORAGE_KEYS.language, code));
};
