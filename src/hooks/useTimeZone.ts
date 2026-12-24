import { useSyncExternalStore } from 'react';
import { deviceZone } from '../utils/deviceZone.ts';

const watch = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener);
  window.addEventListener('focus', listener);

  return () => {
    document.removeEventListener('visibilitychange', listener);
    window.removeEventListener('focus', listener);
  };
};

// The time zone the device is in (see deviceZone). No event says that it changed: it is looked at when the app comes
// back into view, as after a flight.
export const useTimeZone = () => useSyncExternalStore(watch, deviceZone);
