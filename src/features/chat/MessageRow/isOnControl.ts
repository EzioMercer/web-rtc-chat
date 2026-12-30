import type { SyntheticEvent } from 'react';

// On something of its own (a link, a button, a file to open, a player): a double tap there isn't a reaction.
export const isOnControl = (e: SyntheticEvent) => (
  e.target instanceof Element && e.target.closest('a, button, input, video, audio, [data-player]') !== null
);
