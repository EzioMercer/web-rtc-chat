import type { TextRef } from '../../../core/i18n/types.ts';

const HOUR_MS = 60 * 60_000;

// How long a chat can be snoozed, besides until we end it.
export const LENGTHS: { ms: number; text: TextRef }[] = [
  { ms: HOUR_MS, text: { key: 'left.wholeHours', values: { count: 1 } } },
  { ms: 8 * HOUR_MS, text: { key: 'left.wholeHours', values: { count: 8 } } },
  { ms: 7 * 24 * HOUR_MS, text: { key: 'left.wholeWeeks', values: { count: 1 } } },
];
