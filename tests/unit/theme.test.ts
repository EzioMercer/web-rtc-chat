import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSaving } from '../../src/core/history/isSaving.ts';
import { darkLook } from '../../src/core/theme/darkLook.ts';
import { lookFor } from '../../src/core/theme/lookFor.ts';
import { readTheme } from '../../src/core/theme/readTheme.ts';
import { saveTheme } from '../../src/core/theme/saveTheme.ts';
import { ContrastChoice, Look, ThemeChoice } from '../../src/core/theme/types.ts';

vi.mock('../../src/core/history/isSaving.ts', () => ({ isSaving: vi.fn(() => true) }));

const THEMES = [ThemeChoice.System, ThemeChoice.Light, ThemeChoice.Dark];
const CONTRASTS = [ContrastChoice.System, ContrastChoice.On, ContrastChoice.Off];

// The browser's storage, as a map.
const storage = () => {
  const saved = new Map<string, string>();

  return {
    saved,
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  };
};

const blocked = {
  getItem: () => {
    throw new Error('blocked');
  },
};

// What index.html's own script puts on the page before the app's code.
const firstPaint = (localStorage: object, dark: boolean, contrast: boolean) => {
  const page = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const script = /<script>([\s\S]*?)<\/script>/.exec(page)?.[1] ?? '';
  const document = { documentElement: { dataset: {} as Record<string, string> } };

  const matchMedia = (query: string) => ({
    matches: query.includes('contrast') ? contrast : query.includes('dark') && dark,
  });

  runInNewContext(script, { document, localStorage, matchMedia });

  return document.documentElement.dataset.theme;
};

afterEach(() => vi.unstubAllGlobals());

describe('the theme shown', () => {
  it('follows the device, or the choice', () => {
    const device = { dark: true, contrast: false };

    expect(lookFor({ theme: ThemeChoice.System, contrast: ContrastChoice.System }, device)).toBe(Look.Dark);
    expect(lookFor({ theme: ThemeChoice.Light, contrast: ContrastChoice.System }, device)).toBe(Look.Light);
    expect(lookFor({ theme: ThemeChoice.System, contrast: ContrastChoice.On }, device)).toBe(Look.DarkContrast);
    expect(lookFor({ theme: ThemeChoice.Light, contrast: ContrastChoice.Off }, { dark: true, contrast: true }))
      .toBe(Look.Light);
  });

  it('is the same before the first paint as after, for every choice and device', () => {
    for (const theme of THEMES) {
      for (const contrast of CONTRASTS) {
        for (const dark of [false, true]) {
          for (const more of [false, true]) {
            const localStorage = storage();

            vi.stubGlobal('localStorage', localStorage);
            saveTheme({ theme, contrast });
            expect(readTheme()).toEqual({ theme, contrast });
            expect(firstPaint(localStorage, dark, more)).toBe(lookFor({ theme, contrast }, { dark, contrast: more }));
          }
        }
      }
    }
  });

  it('follows the device when nothing, or nothing sensible, is saved, or storage is blocked', () => {
    const auto = { theme: ThemeChoice.System, contrast: ContrastChoice.System };

    for (const value of [null, '', 'x', '9,9', '-1', '1.5,Auto', 'Auto,On']) {
      const localStorage = { ...storage(), getItem: () => value };

      vi.stubGlobal('localStorage', localStorage);
      expect(readTheme()).toEqual(auto);
      expect(firstPaint(localStorage, true, false)).toBe(Look.Dark);
    }

    vi.stubGlobal('localStorage', blocked);
    expect(readTheme()).toEqual(auto);
    expect(firstPaint(blocked, false, true)).toBe(Look.LightContrast);
    expect(() => saveTheme({ theme: ThemeChoice.Dark, contrast: ContrastChoice.System })).not.toThrow();
  });

  it('keeps nothing while it follows the device in both', () => {
    const localStorage = storage();

    vi.stubGlobal('localStorage', localStorage);
    saveTheme({ theme: ThemeChoice.Dark, contrast: ContrastChoice.On });
    expect(localStorage.saved.size).toBe(1);
    saveTheme({ theme: ThemeChoice.System, contrast: ContrastChoice.System });
    expect(localStorage.saved.size).toBe(0);
  });

  it('keeps nothing for a temporary identity', () => {
    const localStorage = storage();

    vi.stubGlobal('localStorage', localStorage);
    vi.mocked(isSaving).mockReturnValueOnce(false);
    saveTheme({ theme: ThemeChoice.Dark, contrast: ContrastChoice.On });
    expect(localStorage.saved.size).toBe(0);
  });

  it('is dark in a call, with the same contrast', () => {
    expect(darkLook(Look.Light)).toBe(Look.Dark);
    expect(darkLook(Look.LightContrast)).toBe(Look.DarkContrast);
    expect(darkLook(Look.Dark)).toBe(Look.Dark);
    expect(darkLook(Look.DarkContrast)).toBe(Look.DarkContrast);
  });
});
