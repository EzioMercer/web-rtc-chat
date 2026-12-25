import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { chosenColors } from '../../src/core/theme/colors/chosenColors.ts';
import { coreColors } from '../../src/core/theme/colors/coreColors.ts';
import { isColorValue } from '../../src/core/theme/colors/isColorValue.ts';
import { partsCss } from '../../src/core/theme/colors/partsCss.ts';
import { partsOf } from '../../src/core/theme/colors/partsOf.ts';
import { readColors } from '../../src/core/theme/colors/readColors.ts';
import { themeColors } from '../../src/core/theme/colors/themeColors.ts';
import type { ColorParts } from '../../src/core/theme/colors/types.ts';
import { writeColors } from '../../src/core/theme/colors/writeColors.ts';
import { Look } from '../../src/core/theme/types.ts';

// As much of the browser as reading a file takes: whole rules, one after another. What real browsers make of worse
// files is in scripts/e2e-theme.mjs.
class Rule {
  selectorText: string;
  style: Iterable<string> & { getPropertyValue: (name: string) => string };

  constructor(selector: string, body: string) {
    const values = new Map([...body.matchAll(/([\w-]+):([^;]*)/g)].map(([, name, value]) => [name, value.trim()]));

    this.selectorText = selector.trim().replaceAll('\'', '"');
    this.style = {
      [Symbol.iterator]: () => values.keys(),
      getPropertyValue: name => values.get(name) ?? '',
    };
  }
}

class Sheet {
  cssRules: Rule[] = [];

  replaceSync(text: string) {
    this.cssRules = [...text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .map(([, selector, body]) => new Rule(selector, body));
  }
}

const NOTHING: ColorParts = partsOf('');

const read = (text: string) => readColors(text) ?? { parts: null, skipped: null };

beforeAll(() => {
  vi.stubGlobal('CSSStyleSheet', Sheet);
  vi.stubGlobal('CSSStyleRule', Rule);
  vi.stubGlobal('CSS', {
    supports: (_: string, value: string) => /^(#([0-9a-f]{3,4}){1,2}|gold|transparent|inherit|[\w-]+\(.*\)?)$/i.test(value),
  });
});

afterAll(() => vi.unstubAllGlobals());

describe('a colour file', () => {
  it('has every colour of the app, and nothing that isn\'t one', () => {
    const file = writeColors(NOTHING);

    Object.entries(coreColors).forEach(([name, color]) => expect(file).toContain(`\n  ${name}: ${color};\n`));
    Object.values(Look).forEach((look) => {
      const theme = file.slice(file.indexOf(`[data-theme='${look}'] {`)).split('\n}')[0];

      Object.entries(themeColors[look]).forEach(([name, color]) => expect(theme).toContain(`\n  ${name}: ${color};`));
    });
    expect(file).not.toMatch(/shadow|--line-|color-scheme|undefined|\n\n\n/);
    // What our own files say about the colours is read by anyone here: no names of our code.
    expect(file).not.toMatch(/core\/|themes\/|\(see |[a-z][A-Z]\w+ /);
  });

  it('opened as it was saved, changes nothing', () => {
    expect(read(writeColors(NOTHING))).toEqual({ parts: NOTHING, skipped: [] });
  });

  it('saved with a chosen colour, gives the same colours', () => {
    const chosen = chosenColors('#ffd60a');
    const { parts, skipped } = read(writeColors(chosen));

    expect(skipped).toEqual([]);
    expect(parts?.core).toEqual(chosen.core);
    Object.values(Look).forEach((look) => {
      const own = themeColors[look];

      expect({ ...own, ...parts?.looks[look] }).toEqual({ ...own, ...chosen.looks[look] });
    });
  });

  it('keeps only what differs, each in its part, and is saved so again', () => {
    const { parts } = read(`
      :root { --blue-70: #007b45; --blue-75: #3350CD; }
      [data-theme='light'] { --mine-surface: gold; --text-main: var(--gray-95); }
      [data-theme='dark'], [data-theme='dark-contrast'] { --text-soft: var(--gray-20); --gray-95: #222222; }
    `);

    const dark = { '--text-soft': 'var(--gray-20)', '--gray-95': '#222222' };

    expect(parts).toEqual({
      core: { '--blue-70': '#007b45' },
      looks: {
        [Look.Light]: { '--mine-surface': 'gold' },
        [Look.Dark]: dark,
        [Look.LightContrast]: {},
        [Look.DarkContrast]: dark,
      },
    });
    expect(read(writeColors(parts ?? NOTHING)).parts).toEqual(parts);
  });

  it('gives a theme\'s name said for all to each theme that doesn\'t say it', () => {
    const { parts } = read(':root { --mine-surface: gold; } [data-theme=\'dark\'] { --mine-surface: #123456; }');

    expect(Object.values(Look).map(look => parts?.looks[look]['--mine-surface']))
      .toEqual(['gold', '#123456', 'gold', 'gold']);
  });

  it('says what it didn\'t use', () => {
    const { parts, skipped } = read(`
      :root { --blue-70: url(https://example.com/x); --pink-70: #ff00ff; --blue-60: var(--blue-70); }
      [data-theme='light'] { --shadow-s: none; --text-main: var(--fill-accent); color: red; }
      .button { --blue-50: #ffffff; }
    `);

    expect(parts).toEqual(NOTHING);
    expect(skipped).toEqual(['--blue-70', '--pink-70', '--blue-60', '--shadow-s', '--text-main']);
  });

  it('is none when it has nothing of ours', () => {
    [
      '',
      'Hello',
      ':root { --pink-70: #ff00ff; }',
      '.button { --blue-70: #ff00ff; }',
      '[data-theme=\'mine\'] { --text-main: #fff; }',
    ].forEach(text => expect(readColors(text)).toBeNull());
  });

  it.each([
    'url(https://example.com/x)',
    'gold url(//example.com)',
    'image-set("x" 1x)',
    'env(x) url(x)',
    'attr(title)',
    'var(--unknown)',
    'var(--blue-70, url(x))',
    'color-mix(in srgb, var(--blue-70) 50%, url(x))',
    'rgb(1 2 3',
    '#fff;} body {display:none',
    '#fff /*',
    '\\75 rl(x)',
    'inherit',
    '',
    `#${'f'.repeat(300)}`,
  ])('takes no %s for a colour', (value) => {
    expect(isColorValue(value, true)).toBe(false);
  });

  it.each([
    '#FFE14D',
    '#fffc',
    'gold',
    'rgb(1 2 3 / 0.5)',
    'var( --blue-70 )',
    'color-mix(in srgb, var(--gray-0) 88%, transparent)',
  ])('takes %s for one', (value) => {
    expect(isColorValue(value, true)).toBe(true);
  });
});

describe('the styles made from it', () => {
  const parts: ColorParts = {
    core: { '--blue-70': '#ffffff' },
    looks: { ...NOTHING.looks, [Look.Light]: { '--text-main': '#ffffff' }, [Look.Dark]: { '--text-main': '#000000' } },
  };

  it('are read back as they were, on one line', () => {
    expect(partsOf(partsCss(parts))).toEqual(parts);
    expect(partsOf(partsCss(parts, [Look.Light]))).toEqual(parts);
    expect(partsCss(parts, [Look.Light])).not.toContain('\n');
  });

  it('leave the windows that lead back in our colours, in the themes that are hard to read', () => {
    const css = partsCss(parts, [Look.Light]);

    expect(css).toContain('[data-theme][data-theme="light"]:not([data-colors]){--text-main:#ffffff}');
    expect(css).toContain(`[data-theme][data-theme="light"][data-colors]{--blue-70:${coreColors['--blue-70']}}`);
    expect(css).toContain('[data-theme][data-theme="dark"]{--text-main:#000000}');
  });
});
