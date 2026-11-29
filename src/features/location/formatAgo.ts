import type { TextRef } from '../../core/i18n/types.ts';

// 20000 ms -> "20 s ago"; "just now" under 10 s.
export const formatAgo = (ms: number): TextRef => {
  const seconds = Math.max(0, Math.round(ms / 1000));

  if (seconds < 10) {
    return { key: 'ago.justNow' };
  }

  if (seconds < 60) {
    return { key: 'ago.seconds', values: { count: Math.floor(seconds / 10) * 10 } };
  }

  if (seconds < 3600) {
    return { key: 'ago.minutes', values: { count: Math.floor(seconds / 60) } };
  }

  return { key: 'ago.hours', values: { count: Math.floor(seconds / 3600) } };
};
