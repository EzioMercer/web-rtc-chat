import type { TextRef } from '../core/i18n/types.ts';

// 95000 ms -> "about 2 min"; short waits are "a few seconds".
export const formatWait = (ms: number): TextRef => {
  const seconds = ms / 1000;

  if (seconds < 10) {
    return { key: 'wait.seconds' };
  }

  if (seconds < 60) {
    return { key: 'wait.aboutSeconds', values: { count: Math.round(seconds / 10) * 10 } };
  }

  if (seconds < 3600) {
    return { key: 'wait.aboutMinutes', values: { count: Math.round(seconds / 60) } };
  }

  return { key: 'wait.aboutHours', values: { count: Math.round(seconds / 360) / 10 } };
};
