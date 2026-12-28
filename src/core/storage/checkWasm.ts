import { AppError } from '../i18n/AppError.ts';
import type { PlainKey } from '../i18n/types.ts';

// Throws `text` where WebAssembly is turned off (Apple's Lockdown Mode does that): SQLite, which keeps everything
// saved, and Argon2id, which makes a key of a passphrase, are made of it. Asked before anything is begun that needs
// them.
export const checkWasm = (text: PlainKey = 'errors.noWasm') => {
  if (typeof WebAssembly !== 'object') {
    throw new AppError(text);
  }
};
