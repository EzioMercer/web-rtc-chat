import { workerInstalled } from '../worker/workerInstalled.ts';
import { KEEP_WAIT_MS } from './config.ts';
import { fetchVersion } from './fetchVersion.ts';
import type { AppUpdate } from './types.ts';

// Has the worker look for the new version now. True once a newer one has all its files here and waits to be opened.
const keepNewVersion = async (): Promise<boolean> => {
  const registration = await navigator.serviceWorker?.getRegistration();

  if (!registration?.active) {
    return false;
  }

  // One can wait already while a still newer one is out: if that can't be had, the one that waits will do.
  await registration.update().catch(() => undefined);
  await workerInstalled(registration);

  return Boolean(registration.waiting);
};

// A newer version than this page's on the site, or null. Its files are downloaded first, so the reload that opens it
// waits for nothing; if they can't be (no worker, no room), it is said all the same.
export const findUpdate = async (): Promise<AppUpdate | null> => {
  const latest = await fetchVersion();

  if (!latest || latest.built <= __APP_BUILT__) {
    return null;
  }

  const kept = await Promise.race([
    keepNewVersion().catch(() => false),
    new Promise<false>((resolve) => {
      window.setTimeout(() => resolve(false), KEEP_WAIT_MS);
    }),
  ]);

  return { ...latest, kept };
};
