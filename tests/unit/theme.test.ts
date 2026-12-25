import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSaving } from '../../src/core/history/isSaving.ts';
import type { RootState } from '../../src/store/store.ts';
import { chooseColor } from '../../src/store/thunks/theme/chooseColor.ts';
import { refreshColors } from '../../src/store/thunks/theme/refreshColors.ts';
import { colorsCss } from '../../src/core/theme/colors/colorsCss.ts';
import { COLORS_STYLE } from '../../src/core/theme/config.ts';
import { darkLook } from '../../src/core/theme/darkLook.ts';
import { lookFor } from '../../src/core/theme/lookFor.ts';
import { motionFor } from '../../src/core/theme/motionFor.ts';
import { readTheme } from '../../src/core/theme/readTheme.ts';
import { saveTheme } from '../../src/core/theme/saveTheme.ts';
import {
  AnimationsChoice,
  ContrastChoice,
  type DeviceLook,
  Look,
  Motion,
  ThemeChoice,
} from '../../src/core/theme/types.ts';

vi.mock('../../src/core/history/isSaving.ts', () => ({ isSaving: vi.fn(() => true) }));
vi.mock('../../src/store/thunks/theme/chooseColor.ts', () => ({ chooseColor: vi.fn() }));

const THEMES = [ThemeChoice.System, ThemeChoice.Light, ThemeChoice.Dark];
const CONTRASTS = [ContrastChoice.System, ContrastChoice.On, ContrastChoice.Off];
const ANIMATIONS = [AnimationsChoice.System, AnimationsChoice.On, AnimationsChoice.Off];

const SYSTEM = {
  theme: ThemeChoice.System,
  contrast: ContrastChoice.System,
  animations: AnimationsChoice.System,
  colors: null,
};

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
const firstPaint = (localStorage: object, { dark, contrast, still }: DeviceLook) => {
  const page = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const script = /<script>([\s\S]*?)<\/script>/.exec(page)?.[1] ?? '';
  const styles: { id: string; textContent: string }[] = [];
  const document = {
    documentElement: { dataset: {} as Record<string, string> },
    createElement: () => ({}),
    head: { append: (style: { id: string; textContent: string }) => styles.push(style) },
  };

  const matchMedia = (query: string) => ({
    matches: (query.includes('contrast') && contrast)
      || (query.includes('dark') && dark)
      || (query.includes('reduced-motion') && still),
  });

  runInNewContext(script, { document, localStorage, matchMedia });

  return { ...document.documentElement.dataset, ...(styles.length && { styles }) };
};

afterEach(() => vi.unstubAllGlobals());

describe('the theme shown', () => {
  it('follows the device, or the choice', () => {
    const device = { dark: true, contrast: false, still: false };

    expect(lookFor(SYSTEM, device)).toBe(Look.Dark);
    expect(lookFor({ ...SYSTEM, theme: ThemeChoice.Light }, device)).toBe(Look.Light);
    expect(lookFor({ ...SYSTEM, contrast: ContrastChoice.On }, device)).toBe(Look.DarkContrast);
    expect(lookFor({ theme: ThemeChoice.Light, contrast: ContrastChoice.Off }, { ...device, contrast: true }))
      .toBe(Look.Light);
  });

  it('moves as the device asks, or as chosen', () => {
    const device = { dark: false, contrast: false, still: true };

    expect(motionFor(AnimationsChoice.System, device)).toBe(Motion.Off);
    expect(motionFor(AnimationsChoice.On, device)).toBe(Motion.On);
    expect(motionFor(AnimationsChoice.System, { ...device, still: false })).toBe(Motion.On);
    expect(motionFor(AnimationsChoice.Off, { ...device, still: false })).toBe(Motion.Off);
  });

  it('is the same before the first paint as after, for every choice and device', () => {
    const both = [false, true];
    const settings = THEMES.flatMap(theme => (
      CONTRASTS.flatMap(contrast => ANIMATIONS.map(animations => ({ ...SYSTEM, theme, contrast, animations })))));
    const devices = both.flatMap(dark => both.flatMap(contrast => both.map(still => ({ dark, contrast, still }))));

    for (const chosen of settings) {
      const localStorage = storage();

      vi.stubGlobal('localStorage', localStorage);
      saveTheme(chosen);
      expect(readTheme()).toEqual(chosen);

      for (const device of devices) {
        expect(firstPaint(localStorage, device))
          .toEqual({ theme: lookFor(chosen, device), motion: motionFor(chosen.animations, device) });
      }
    }
  });

  it('follows the device when nothing, or nothing sensible, is saved, or storage is blocked', () => {
    for (const value of [null, '', 'x', '9,9,9', '-1', '1.5,System', 'System,On,Off']) {
      const localStorage = { ...storage(), getItem: () => value };

      vi.stubGlobal('localStorage', localStorage);
      expect(readTheme()).toEqual(SYSTEM);
      expect(firstPaint(localStorage, { dark: true, contrast: false, still: true }))
        .toEqual({ theme: Look.Dark, motion: Motion.Off });
    }

    vi.stubGlobal('localStorage', blocked);
    expect(readTheme()).toEqual(SYSTEM);
    expect(firstPaint(blocked, { dark: false, contrast: true, still: false }))
      .toEqual({ theme: Look.LightContrast, motion: Motion.On });
    expect(() => saveTheme({ ...SYSTEM, theme: ThemeChoice.Dark })).not.toThrow();
  });

  it('keeps nothing while it follows the device in all of it', () => {
    const localStorage = storage();

    vi.stubGlobal('localStorage', localStorage);
    saveTheme({ ...SYSTEM, animations: AnimationsChoice.Off });
    expect(localStorage.saved.size).toBe(1);
    saveTheme(SYSTEM);
    expect(localStorage.saved.size).toBe(0);
  });

  it('keeps the colour chosen with the styles made from it, there from the first paint', () => {
    const localStorage = storage();
    const colors = { main: '#d81b60', css: colorsCss('#d81b60') };
    const device = { dark: false, contrast: false, still: false };

    vi.stubGlobal('localStorage', localStorage);
    saveTheme({ ...SYSTEM, colors });
    expect(readTheme()).toEqual({ ...SYSTEM, colors });
    expect(firstPaint(localStorage, device))
      .toEqual({ theme: Look.Light, motion: Motion.On, styles: [{ id: COLORS_STYLE, textContent: colors.css }] });

    ['0,0,0,red\nx{}', '0,0,0,#d81b60', '0,0,0,#D81B60;\nx{}'].forEach((odd) => {
      localStorage.setItem([...localStorage.saved.keys()][0], odd);
      expect(readTheme()).toEqual(SYSTEM);
    });
  });

  it('keeps the colours of a file, too, as they are', () => {
    const localStorage = storage();
    const colors = { main: null, css: '@media (forced-colors:none){:root:root{--blue-70:#007b45}}' };
    const choose = vi.mocked(chooseColor).mockClear();

    vi.stubGlobal('localStorage', localStorage);
    saveTheme({ ...SYSTEM, colors });
    expect(readTheme()).toEqual({ ...SYSTEM, colors });
    expect(firstPaint(localStorage, { dark: false, contrast: false, still: false }).styles)
      .toEqual([{ id: COLORS_STYLE, textContent: colors.css }]);
    refreshColors()(vi.fn(), () => ({ theme: { ...SYSTEM, colors } }) as unknown as RootState, undefined);
    expect(choose).not.toHaveBeenCalled();
  });

  it('makes a colour\'s styles again after an update that makes them differently', () => {
    const look = (css: string | null) => {
      const theme = { ...SYSTEM, colors: css === null ? null : { main: '#d81b60', css } };

      vi.mocked(chooseColor).mockClear();
      refreshColors()(vi.fn(), () => ({ theme }) as RootState, undefined);

      return vi.mocked(chooseColor).mock.calls;
    };

    expect(look('as another version made them')).toEqual([['#d81b60']]);
    expect(look(colorsCss('#d81b60'))).toEqual([]);
    expect(look(null)).toEqual([]);
  });

  it('keeps nothing for a temporary identity', () => {
    const localStorage = storage();

    vi.stubGlobal('localStorage', localStorage);
    vi.mocked(isSaving).mockReturnValueOnce(false);
    saveTheme({ ...SYSTEM, theme: ThemeChoice.Dark });
    expect(localStorage.saved.size).toBe(0);
  });

  it('is dark in a call, with the same contrast', () => {
    expect(darkLook(Look.Light)).toBe(Look.Dark);
    expect(darkLook(Look.LightContrast)).toBe(Look.DarkContrast);
    expect(darkLook(Look.Dark)).toBe(Look.Dark);
    expect(darkLook(Look.DarkContrast)).toBe(Look.DarkContrast);
  });
});
