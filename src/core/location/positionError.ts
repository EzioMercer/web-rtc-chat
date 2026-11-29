import type { PlainKey } from '../i18n/types.ts';

// What went wrong while finding the place.
export const positionError = (err: unknown): PlainKey => {
  const code = (err as GeolocationPositionError | null)?.code;

  if (code === 1) {
    return 'position.blocked';
  }

  if (code === 3) {
    return 'position.timeout';
  }

  return 'position.notFound';
};
