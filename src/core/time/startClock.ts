import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import { kv } from '../storage/kv.ts';
import { checkTime } from './checkTime.ts';
import { clockDrift } from './clockDrift.ts';
import { clockListeners } from './clockListeners.ts';
import { clockState } from './clockState.ts';
import { RECHECK_MS, RETRY_FIRST_MS, RETRY_MOST_MS, WATCH_EVERY_MS } from './config.ts';
import { watchClock } from './watchClock.ts';

let started = false;

// Starts the app's clock, once per page: the saved difference to the world's time stands in at once, then the time
// is checked (see checkTime) at start, when the device comes back online, when the device clock jumps (see watchClock;
// also looked at whenever the app is shown again, as the device may have slept), and every RECHECK_MS; after a check
// where no source answered, when the app is shown again and soon anyway, then less and less often. `onChecked` runs
// after each check that gave the world's time.
export const startClock = async (onChecked: () => void): Promise<void> => {
  if (started) {
    return;
  }

  started = true;
  clockListeners.add(onChecked);
  clockState.drift = clockDrift();

  const saved = await kv.get<unknown>(STORAGE_KEYS.clock).catch(() => undefined);

  if (typeof saved === 'number' && Number.isFinite(saved)) {
    clockState.offset = saved;
    clockState.everChecked = true;
  }

  let timer = 0;
  let retry = RETRY_FIRST_MS;

  const check = async () => {
    const ok = await checkTime();

    window.clearTimeout(timer);
    timer = window.setTimeout(() => void check(), ok ? RECHECK_MS : retry);
    retry = ok ? RETRY_FIRST_MS : Math.min(retry * 2, RETRY_MOST_MS);
  };

  window.setInterval(() => {
    if (watchClock()) {
      void check();
    }
  }, WATCH_EVERY_MS);
  window.addEventListener('online', () => void check());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (watchClock() || clockState.world === null)) {
      void check();
    }
  });

  await check();
};
