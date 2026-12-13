import type { GeoPoint } from '../chat/types.ts';
import { AREA_DEG, AREA_GRID_DEG } from './config.ts';

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

const snap = (value: number) => Math.round(value / AREA_GRID_DEG) * AREA_GRID_DEG;

// Rounded so that floating-point leftovers (0.30000000000000004) don't make one area look like two.
const tidy = (value: number) => Number(value.toFixed(4));

// The area sent with a search: a box AREA_DEG tall around `near` snapped to the grid (wider in degrees away from the
// equator, so it is about as wide as it is tall), as Nominatim's viewbox: west, south, east, north. Every spot in one
// grid cell gives the same box, so it can't tell where in it we are; the box always holds `near`.
export const roughArea = (near: GeoPoint): [number, number, number, number] => {
  const lat = clamp(snap(near.lat), 90);
  const lng = clamp(snap(near.lng), 180);
  const half = AREA_DEG / 2;
  const wide = Math.min(180, half / Math.max(0.01, Math.cos((Math.min(Math.abs(lat) + half, 90) * Math.PI) / 180)));

  return [
    tidy(clamp(lng - wide, 180)),
    tidy(clamp(lat - half, 90)),
    tidy(clamp(lng + wide, 180)),
    tidy(clamp(lat + half, 90)),
  ];
};
