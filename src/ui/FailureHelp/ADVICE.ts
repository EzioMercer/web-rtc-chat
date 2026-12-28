import type { PlainKey } from '../../core/i18n/types.ts';
import { FailureKind } from '../../core/failure/types.ts';

// What to try for each failure, the likeliest first.
export const ADVICE: Record<FailureKind, PlainKey[]> = {
  [FailureKind.Storage]: [
    'failed.do.restart',
    'failed.do.allow',
    'failed.do.private',
    'failed.do.lockdown',
    'failed.do.space',
    'failed.do.browser',
  ],
  [FailureKind.MissingFile]: ['failed.do.online'],
  [FailureKind.Slow]: [],
  [FailureKind.Other]: [],
};
