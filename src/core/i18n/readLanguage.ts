import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import { kv } from '../storage/kv.ts';
import { LANGUAGES } from './languageFiles.ts';

// The language chosen on this device, or null to follow the device (also for one this version doesn't have).
export const readLanguage = async (): Promise<string | null> => {
  try {
    const saved = await kv.get<unknown>(STORAGE_KEYS.language);

    return typeof saved === 'string' && LANGUAGES.includes(saved) ? saved : null;
  } catch {
    return null;
  }
};
