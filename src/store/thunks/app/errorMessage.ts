import { MissingFile } from '../../../core/failure/MissingFile.ts';
import { AppError } from '../../../core/i18n/AppError.ts';
import type { PlainKey, TextRef } from '../../../core/i18n/types.ts';

// What to tell the user about whatever was thrown, as a text to translate where it is shown.
// `fallback` replaces the generic sentence for something unexpected.
export const errorMessage = (err: unknown, fallback?: PlainKey): TextRef => {
  if (err instanceof AppError) {
    return err.text;
  }

  if (err instanceof MissingFile) {
    return { key: 'failed.missing' };
  }

  if (err instanceof DOMException && err.name === 'NotAllowedError') {
    return { key: 'errors.passkeyCancelled' };
  }

  if (fallback) {
    return { key: fallback };
  }

  // Something unexpected (often the browser's own words): shown as it is, after a sentence of ours.
  return err instanceof Error && err.message
    ? { key: 'errors.withDetail', values: { detail: err.message } }
    : { key: 'errors.unknown' };
};
