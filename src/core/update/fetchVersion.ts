import type { AppVersion } from './types.ts';

// The version of the app the site serves now (see vite.config.ts).
export const fetchVersion = async (): Promise<AppVersion | null> => {
  const response = await fetch(`${import.meta.env.BASE_URL}version.json`, {
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });

  if (!response.ok) {
    return null;
  }

  const { version, built } = await response.json() as { version?: unknown; built?: unknown };

  return typeof version === 'string' && typeof built === 'number' ? { version, built } : null;
};
