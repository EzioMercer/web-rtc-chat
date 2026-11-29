import type { PlainKey, TextRef, TextValues } from './types.ts';

// An error meant for the user: it carries a text key (see errorMessage), so the screen showing it says it in the
// language shown. Its message is the key, for logs.
export class AppError extends Error {
  readonly text: TextRef;

  constructor(key: PlainKey, values?: TextValues) {
    super(key);
    this.name = 'AppError';
    this.text = { key, values };
  }
}
