import { validPoint } from '../location/validPoint.ts';
import { MAX_NAME_CHARS } from './config.ts';
import type { FoundPlace } from './FoundPlace.ts';

// A house number or the like, shown with the street after it: "12, Nizami Street".
const SHORT_NUMBER = /^[^,]{0,10}\d[^,]{0,10}$/;

const text = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, MAX_NAME_CHARS) : '');

const number = (value: unknown) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN);

// Nominatim's box is [south, north, west, east] as strings; ours is west, south, east, north.
const boundsOf = (value: unknown): FoundPlace['bounds'] => {
  if (!Array.isArray(value) || value.length !== 4) {
    return undefined;
  }

  const [south, north, west, east] = value.map(number);
  const fine = [south, north].every(lat => Math.abs(lat) <= 90) && [west, east].every(lng => Math.abs(lng) <= 180)
    && south <= north && west <= east;

  return fine ? [west, south, east, north] : undefined;
};

// The name and the rest of the address, from Nominatim's name and its whole address line.
const namesOf = (name: string, line: string) => {
  const parts = line.split(',').map(part => part.trim()).filter(Boolean);
  const shown = name || (parts.length > 1 && SHORT_NUMBER.test(parts[0]) ? `${parts[0]}, ${parts[1]}` : parts[0] ?? '');
  const taken = shown.split(',').length;
  const rest = parts.slice(0, taken).join(', ') === shown ? parts.slice(taken) : parts;

  return { name: shown.slice(0, MAX_NAME_CHARS), detail: rest.join(', ').slice(0, MAX_NAME_CHARS) };
};

// Nominatim's answer (format=jsonv2), which comes from outside: only places with a real point and a name are kept,
// anything else is left out; never throws.
export const parsePlaces = (answer: unknown): FoundPlace[] => {
  if (!Array.isArray(answer)) {
    return [];
  }

  return answer.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) {
      return [];
    }

    const found = item as Record<string, unknown>;
    const point = { lat: number(found.lat), lng: number(found.lon) };
    const { name, detail } = namesOf(text(found.name), text(found.display_name));

    if (!validPoint(point) || !name) {
      return [];
    }

    const bounds = boundsOf(found.boundingbox);

    return [{ ...point, name, detail, ...(bounds ? { bounds } : {}) }];
  });
};
