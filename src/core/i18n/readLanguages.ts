import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import { kv } from '../storage/kv.ts';
import { ENGLISH, LANGUAGES } from './languageFiles.ts';

// The languages downloaded to this device, besides English (only ones this version has).
export const readLanguages = async (): Promise<string[]> => {
  try {
    const saved = await kv.get<unknown>(STORAGE_KEYS.languages);

    return Array.isArray(saved)
      ? LANGUAGES.filter(code => code !== ENGLISH && saved.includes(code))
      : [];
  } catch {
    return [];
  }
};
