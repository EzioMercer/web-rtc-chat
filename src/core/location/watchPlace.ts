import type { GeoPoint } from '../../store/chat/types.ts';
import { FIX_TIMEOUT_MS } from './config.ts';
import { toGeoPoint } from './toGeoPoint.ts';

// Follows where this device is while a window is open: each new fix as it comes (they usually get more accurate
// over the first seconds). An error counts only before the first fix (blocked, or none in FIX_TIMEOUT_MS). Returns
// the way to stop.
export const watchPlace = (onPlace: (point: GeoPoint) => void, onError: (err: unknown) => void): (() => void) => {
  if (!('geolocation' in navigator)) {
    onError(new Error('No geolocation'));

    return () => undefined;
  }

  let found = false;
  const watch = navigator.geolocation.watchPosition(
    (position) => {
      found = true;
      onPlace(toGeoPoint(position));
    },
    (err) => {
      if (!found) {
        onError(err);
      }
    },
    { enableHighAccuracy: true, timeout: FIX_TIMEOUT_MS, maximumAge: 0 },
  );

  return () => navigator.geolocation.clearWatch(watch);
};
