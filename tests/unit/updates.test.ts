import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KEEP_WAIT_MS } from '../../src/core/update/config.ts';
import { findUpdate } from '../../src/core/update/findUpdate.ts';

// The page was built at 1000.
const OWN = 1000;

const site = (body: unknown, ok = true) => vi.stubGlobal('fetch', () => Promise.resolve({
  ok,
  json: () => Promise.resolve(body),
}));

// A worker being installed, which ends as told.
class Installing extends EventTarget {
  state = 'installing';

  end(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

type Registration = {
  active: object | null;
  waiting: object | null;
  installing: Installing | null;
  update: () => Promise<void>;
};

// The device's registration; `update` is what looking for a new version finds.
const worker = (found: Partial<Registration> = {}) => {
  const registration: Registration = {
    active: {},
    waiting: null,
    installing: null,
    update: () => Promise.resolve(),
    ...found,
  };

  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: () => Promise.resolve(registration) } });

  return registration;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('__APP_BUILT__', OWN);
  site({ version: 'next', built: 2000 });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('findUpdate', () => {
  it('says nothing about this version, an older one or an odd answer', async () => {
    worker();

    for (const body of [{ version: 'own', built: OWN }, { version: 'old', built: 500 }, { version: 'odd' }, {}]) {
      site(body);
      expect(await findUpdate()).toBeNull();
    }

    site({ version: 'next', built: 2000 }, false);
    expect(await findUpdate()).toBeNull();
  });

  it('waits until the files of a newer one are here', async () => {
    const next = new Installing();

    const registration = worker({
      update: async () => {
        registration.installing = next;
      },
    });

    const found = vi.fn();

    void findUpdate().then(found);
    await vi.advanceTimersByTimeAsync(5000);
    expect(found).not.toHaveBeenCalled();

    registration.waiting = next;
    next.end('installed');
    await vi.advanceTimersByTimeAsync(0);
    expect(found).toHaveBeenCalledWith({ version: 'next', built: 2000, kept: true });
  });

  it('says it all the same when they can\'t be had, or not in time', async () => {
    const next = new Installing();

    const registration = worker({
      update: async () => {
        registration.installing = next;
      },
    });

    const failed = findUpdate();

    await vi.advanceTimersByTimeAsync(0);
    next.end('redundant');
    expect(await failed).toEqual({ version: 'next', built: 2000, kept: false });

    registration.installing = null;
    registration.update = async () => {
      registration.installing = new Installing();
    };

    const slow = findUpdate();

    await vi.advanceTimersByTimeAsync(KEEP_WAIT_MS);
    expect(await slow).toEqual({ version: 'next', built: 2000, kept: false });
  });

  it('is content with one that waits already when the newest can\'t be looked for', async () => {
    worker({ waiting: {}, update: () => Promise.reject(new TypeError('Failed to fetch')) });
    expect(await findUpdate()).toEqual({ version: 'next', built: 2000, kept: true });
  });

  it('works without a worker', async () => {
    worker({ active: null });
    expect(await findUpdate()).toEqual({ version: 'next', built: 2000, kept: false });
    vi.stubGlobal('navigator', {});
    expect(await findUpdate()).toEqual({ version: 'next', built: 2000, kept: false });
  });
});
