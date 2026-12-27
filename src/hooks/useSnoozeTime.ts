import { useEffect, useState } from 'react';
import { NO_END } from '../core/contacts/config.ts';
import type { Contact } from '../core/contacts/types.ts';
import { now } from '../core/time/now.ts';

// The clock is looked at again at least this often (ms) until a snooze ends, as a device that slept wakes up with its
// timers late.
const SNOOZE_LOOK_MS = 60_000;

// The time to ask isSnoozed with while drawing these contacts: it moves on when the next of their snoozes ends, so what
// is drawn follows. Nothing is waited for while none of them has an end ahead.
export const useSnoozeTime = (contacts: Contact[]) => {
  const [time, setTime] = useState(now);
  // Infinity: none.
  const next = Math.min(...contacts
    .map(({ snoozedUntil = 0 }) => snoozedUntil)
    .filter(until => until > time && until < NO_END));

  useEffect(() => {
    if (next === Infinity) {
      return undefined;
    }

    // A moment after it, so it has surely ended.
    const timer = window.setTimeout(
      () => setTime(now()),
      Math.min(Math.max(next - now(), 0) + 1, SNOOZE_LOOK_MS),
    );

    return () => window.clearTimeout(timer);
  }, [next, time]);

  return time;
};
