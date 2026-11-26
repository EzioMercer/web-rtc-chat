import { filePath, LANGUAGE_FILES } from './languageFiles.ts';
import { loadedTexts } from './state.ts';

// Loads a language's file once (English is built in). Throws for a language the app doesn't have, or when its
// file can't be fetched.
export const loadLanguage = async (code: string): Promise<void> => {
  if (loadedTexts.has(code)) {
    return;
  }

  const load = LANGUAGE_FILES[filePath(code)];

  if (!load) {
    throw new Error(`No language file for ${code}`);
  }

  loadedTexts.set(code, await load());
};
