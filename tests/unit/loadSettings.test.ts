import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSettings } from '../../src/core/identity/loadSettings.ts';
import { DEFAULT_SETTINGS } from '../../src/core/settings/config.ts';

// What the saved settings hold, as readValue would give it.
let saved: unknown = null;

vi.mock('../../src/core/storage/readValue.ts', () => ({ readValue: () => Promise.resolve(saved) }));

beforeEach(() => {
  saved = null;
});

describe('loadSettings: Skip files I already have', () => {
  it('is off on a new device', async () => {
    expect(DEFAULT_SETTINGS.skipKnownFiles).toBe(false);
    expect((await loadSettings()).skipKnownFiles).toBe(false);
  });

  it('is off when settings were saved without it', async () => {
    saved = { echoGuard: 0 };
    expect((await loadSettings()).skipKnownFiles).toBe(false);
  });

  it('reads back on', async () => {
    saved = { skipKnownFiles: true };
    expect((await loadSettings()).skipKnownFiles).toBe(true);
  });

  it('takes anything but true as off', async () => {
    for (const value of [1, 'true', {}, null, false]) {
      saved = { skipKnownFiles: value };
      expect((await loadSettings()).skipKnownFiles).toBe(false);
    }
  });
});

describe('loadSettings: telling contacts when we read their messages', () => {
  it('is on, unless it was saved as off', async () => {
    expect(DEFAULT_SETTINGS.tellSeen).toBe(true);
    expect((await loadSettings()).tellSeen).toBe(true);

    for (const value of [undefined, true, 0, null, 'false']) {
      saved = { tellSeen: value };
      expect((await loadSettings()).tellSeen).toBe(true);
    }

    saved = { tellSeen: false };
    expect((await loadSettings()).tellSeen).toBe(false);
  });
});

describe('loadSettings: letting contacts delete our messages', () => {
  it('is off, unless it was saved as on', async () => {
    expect(DEFAULT_SETTINGS.letDelete).toBe(false);

    for (const value of [undefined, false, 1, 'true', null]) {
      saved = { letDelete: value };
      expect((await loadSettings()).letDelete).toBe(false);
    }

    saved = { letDelete: true };
    expect((await loadSettings()).letDelete).toBe(true);
  });
});

describe('loadSettings: photos in a lower resolution', () => {
  it('is on, unless Original was chosen last', async () => {
    expect(DEFAULT_SETTINGS.sendSmaller).toBe(true);

    for (const value of [undefined, true, 0, null, 'false']) {
      saved = { sendSmaller: value };
      expect((await loadSettings()).sendSmaller).toBe(true);
    }

    saved = { sendSmaller: false };
    expect((await loadSettings()).sendSmaller).toBe(false);
  });
});

describe('loadSettings: pausing their video while nobody looks', () => {
  it('is on, unless it was saved as off', async () => {
    expect(DEFAULT_SETTINGS.pauseUnseenVideo).toBe(true);

    for (const value of [undefined, true, 0, null, 'false']) {
      saved = { pauseUnseenVideo: value };
      expect((await loadSettings()).pauseUnseenVideo).toBe(true);
    }

    saved = { pauseUnseenVideo: false };
    expect((await loadSettings()).pauseUnseenVideo).toBe(false);
  });
});

describe('loadSettings: notifications', () => {
  it('say nothing private and ask for no permission until chosen', async () => {
    const start = { sound: true, banner: true, system: false, names: false, text: false };

    expect(DEFAULT_SETTINGS.notifications).toEqual(start);

    for (const value of [undefined, {}, { names: 1, text: 'true', system: {}, sound: 0 }]) {
      saved = { notifications: value };
      expect((await loadSettings()).notifications).toEqual(start);
    }
  });

  it('read back as chosen', async () => {
    const chosen = { sound: false, banner: false, system: true, names: true, text: true };

    saved = { notifications: chosen };
    expect((await loadSettings()).notifications).toEqual(chosen);
  });
});
