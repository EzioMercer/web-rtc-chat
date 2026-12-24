import { useEffect, useState } from 'react';
import { findUpdate } from '../../core/update/findUpdate.ts';
import type { AppUpdate } from '../../core/update/types.ts';

const CHECK_MS = 30 * 60_000;

// Coming back to the tab asks too, but not again this soon after the last time.
const CHECK_GAP_MS = 10 * 60_000;

// A newer version of the app that the site serves, or null; its files are on this device by then, if they can be.
// Checked every 30 minutes and when coming back to the tab. Nothing changes on its own: reloading is up to the user.
export const useNewVersion = (): AppUpdate | null => {
  const [latest, setLatest] = useState<AppUpdate | null>(null);

  useEffect(() => {
    // The dev server has no version.json.
    if (import.meta.env.DEV) {
      return;
    }

    let checkedAt = 0;

    const check = () => {
      checkedAt = performance.now();
      findUpdate()
        .then(found => found && setLatest(found))
        .catch(() => undefined);
    };

    const onVisible = () => !document.hidden && performance.now() - checkedAt > CHECK_GAP_MS && check();

    const timer = window.setInterval(check, CHECK_MS);

    check();
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return latest;
};
