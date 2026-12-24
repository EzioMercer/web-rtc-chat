import type { SyntheticEvent } from 'react';

// Pressed on a file's caption: its words are chat text, so holding them selects them, as on a text (see MessageText).
export const isOnCaption = (e: SyntheticEvent) => (
  e.target instanceof Element && e.target.closest('[data-text]') !== null
);
