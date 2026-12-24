import { useEffect, useState } from 'react';
import { startOfDay } from '../utils/startOfDay.ts';
import { now } from '../core/time/now.ts';
import { useAppSelector } from '../store/useAppSelector.ts';
import { useTimeZone } from './useTimeZone.ts';

// A moment after midnight, so the new day has surely begun.
const AFTER_MIDNIGHT_MS = 1000;

// The start of today (see startOfDay), changing at midnight, so "Today" becomes "Yesterday" on its own, when a
// time check finds the device clock elsewhere than thought (see app.clockOff), and in another time zone.
export const useToday = () => {
  const clockOff = useAppSelector(state => state.app.clockOff);
  const zone = useTimeZone();
  const [day, setDay] = useState(() => ({ clockOff, zone, today: startOfDay(now()) }));

  // Worked out again while drawing, so the old day is never shown with the new clock or zone. The clock is read inside
  // a function: a plain call while drawing may be answered from what the compiler kept (React Compiler).
  if (day.clockOff !== clockOff || day.zone !== zone) {
    setDay(() => ({ clockOff, zone, today: startOfDay(now()) }));
  }

  const { today } = day;

  useEffect(() => {
    const tomorrow = new Date(today);

    tomorrow.setDate(tomorrow.getDate() + 1);

    const timer = window.setTimeout(
      () => setDay(current => ({ ...current, today: startOfDay(now()) })),
      tomorrow.getTime() - now() + AFTER_MIDNIGHT_MS,
    );

    return () => window.clearTimeout(timer);
  }, [today]);

  return today;
};
