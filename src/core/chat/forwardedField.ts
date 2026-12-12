import type { ForwardMark } from './types.ts';

// What a message says about being forwarded, sent or saved: the mark, or nothing for one's own words.
export const forwardedField = (message: { forwarded?: boolean }): ForwardMark => (
  message.forwarded ? { forwarded: true } : {}
);
