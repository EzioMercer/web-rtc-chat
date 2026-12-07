import type { Message } from '../chat/types.ts';
import { toStored } from './toStored.ts';

// Whether two versions of a message save the same (see toStored): a change only this tab sees, like a file's
// progress, isn't written. The store never changes a message in place, so what didn't change inside it is the very
// same object, and one level is enough.
export const sameStored = (before: Message | undefined, now: Message): boolean => {
  if (before === now) {
    return true;
  }

  if (!before) {
    return false;
  }

  const a: Record<string, unknown> = toStored(before);
  const b: Record<string, unknown> = toStored(now);
  const keys = Object.keys(a);

  return keys.length === Object.keys(b).length && keys.every(key => key in b && a[key] === b[key]);
};
