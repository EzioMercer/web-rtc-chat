import type { GeoPoint } from '../chat/types.ts';

// A place the address search found: its point, its name ("Nizami Street", "12, Nizami Street") and the rest of its
// address ("Sabail, Baku, Azerbaijan"; may be empty), and, when it covers an area, its box (west, south, east, north),
// which says how close to zoom.
export type FoundPlace = GeoPoint & {
  name: string;
  detail: string;
  bounds?: [number, number, number, number];
};
