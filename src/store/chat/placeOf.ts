import type { GeoPoint } from '../../core/chat/types.ts';

// A place without anything else a message has.
export const placeOf = ({ lat, lng, accuracy }: GeoPoint): GeoPoint => ({
  lat,
  lng,
  ...(accuracy === undefined ? {} : { accuracy }),
});
