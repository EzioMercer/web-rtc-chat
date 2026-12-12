import { useEffect, useState } from 'react';
import { now } from '../core/time/now.ts';

// The time now, updated every `every` ms while `active` (for texts like "updated 2 min ago").
export const useNow = (every: number, active = true): number => {
  const [time, setTime] = useState(() => now());

  useEffect(() => {
    if (!active) {
      return undefined;
    }

    const timer = window.setInterval(() => setTime(now()), every);

    return () => window.clearInterval(timer);
  }, [every, active]);

  return time;
};
