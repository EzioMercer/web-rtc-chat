import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { colorsCss } from '../../src/core/theme/colors/colorsCss.ts';
import { FOLLOWING } from '../../src/core/theme/colors/config.ts';
import { coreColors } from '../../src/core/theme/colors/coreColors.ts';
import { followingColors } from '../../src/core/theme/colors/followingColors.ts';
import { OWN_COLOR } from '../../src/core/theme/config.ts';
import { Look } from '../../src/core/theme/types.ts';
import { READY_COLORS } from '../../src/features/settings/AppearanceDialog/READY_COLORS.ts';
import { mapColors } from '../../src/features/location/RealMap/mapColors.ts';
import { contrast, themeColor, themeFile, themeNames } from './helpers/colors.ts';

// WCAG 2.2: words against what they stand on, 4.5 to 1 for AA and 7 to 1 for AAA; icons, marks and the edges of what
// can be used, 3 to 1.
const AA = 4.5;
const AAA = 7;
const GRAPHIC = 3;

const LOOKS = Object.values(Look);

const higher = (look: Look) => look === Look.LightContrast || look === Look.DarkContrast;

const PLAIN = ['app', 'glow', 'panel', 'chat', 'chat-end', 'field', 'raised', 'soft'];
const STATES = ['hover', 'selected'];

const surfaces = (names: string[]) => names.map(name => `surface-${name}`);

// Every pair of colours the app draws words with: the words, then what they can stand on.
const WORDS: [string, string[]][] = [
  ['text-main', [...surfaces([...PLAIN, ...STATES]), 'theirs-surface', 'theirs-soft', 'fill-lit']],
  ['text-soft', [...surfaces([...PLAIN, ...STATES]), 'theirs-surface', 'theirs-soft']],
  ['text-accent', [...surfaces([...PLAIN, ...STATES]), 'theirs-surface', 'theirs-soft']],
  ['text-danger', [...surfaces(PLAIN), 'surface-hover', 'theirs-surface', 'theirs-soft']],
  ['text-warn', [...surfaces([...PLAIN, 'warn']), 'theirs-surface', 'theirs-soft']],
  ['text-ok', surfaces(PLAIN)],
  ['text-on-accent', ['fill-accent', 'fill-accent-hover']],
  ['text-on-fill', [
    'fill-mark',
    'fill-danger',
    'fill-danger-hover',
    'fill-success',
    'fill-success-hover',
  ]],
  ['text-on-avatar', ['fill-avatar']],
  ['mine-text', ['mine-surface', 'mine-soft', 'mine-hover', 'mine-selected', 'mine-lit']],
  ['mine-text-soft', ['mine-surface', 'mine-soft', 'mine-hover']],
  ['mine-text-accent', ['mine-surface', 'mine-soft', 'mine-hover']],
  ['mine-text-danger', ['mine-surface', 'mine-soft']],
  ['mine-text-warn', ['mine-surface']],
  ['mine-text-on-fill', ['mine-fill']],
  ['map-text', ['map-halo']],
  ['media-on-live', ['media-live']],
];

// Marks, icons and edges.
const GRAPHICS: [string, string[]][] = [
  ['stroke-control', surfaces(['app', 'panel', 'field', 'raised', 'soft'])],
  ['stroke-accent', surfaces(['panel', 'chat', 'field', 'selected'])],
  ['stroke-focus', surfaces([...PLAIN, ...STATES])],
  ['fill-mark', surfaces(['panel'])],
  ['fill-online', surfaces(['panel', 'selected'])],
  ['fill-waiting', surfaces(['panel'])],
  ['mine-text-ok', ['mine-surface']],
  ['mine-control', ['mine-surface', 'mine-soft']],
  ['mine-stroke-accent', ['mine-soft', 'mine-selected']],
  ['map-pin', ['map-block', 'map-block-other', 'map-park']],
  ['media-text', ['map-pin']],
];

const tooLow = (look: Look, pairs: [string, string[]][], least: number, css = '') => {
  const color = themeColor(look, css);

  return pairs.flatMap(([front, backs]) => backs
    .map(back => ({ pair: `${front} on ${back}`, ratio: contrast(color(front), color(back)) }))
    .filter(({ ratio }) => ratio < least)
    .map(({ pair, ratio }) => `${pair}: ${ratio.toFixed(2)}`));
};

// A button in the app's colour stands out itself, or the line around it does.
const buttonShows = (look: Look, css = '') => {
  const color = themeColor(look, css);
  const line = color('stroke-button-accent');

  return contrast(line === 'transparent' ? color('fill-accent') : line, color('surface-panel')) >= GRAPHIC;
};

// In the themes with higher contrast: the lines between things, and around what is chosen, told apart from the
// keyboard's, which comes in its place, without seeing colours.
const weakLines = (look: Look, css = '') => [
  ...tooLow(look, [['stroke-soft', surfaces(['app', 'panel', 'chat', 'field', 'raised'])]], AAA, css),
  ...tooLow(look, [['stroke-selected', surfaces(['panel', 'raised'])]], AA, css),
  ...tooLow(look, [['stroke-selected', ['surface-selected', 'stroke-focus']]], GRAPHIC, css),
];

describe('themes', () => {
  it('every theme gives a colour to the same names', () => {
    LOOKS.forEach(look => expect(themeNames(look)).toEqual(themeNames(Look.Light)));
  });

  it('is made only of the core colours, but for shadows, shades and the map', () => {
    LOOKS.forEach((look) => {
      const literals = [...themeFile(look).matchAll(/(--[\w-]+):[^;]*(?:#[0-9a-f]{3,8}\b|rgb\()/g)].map(([, name]) => name);

      expect(literals.filter(name => !/shadow|shade|map/.test(name))).toEqual([]);
    });
  });

  it.each(LOOKS)('%s: every text can be read', (look) => {
    expect(tooLow(look, WORDS, higher(look) ? AAA : AA)).toEqual([]);
  });

  it.each(LOOKS)('%s: the main text is at AAA', (look) => {
    expect(tooLow(look, WORDS.slice(0, 1), AAA)).toEqual([]);
  });

  it.each(LOOKS)('%s: marks, edges and the focus stand out', (look) => {
    expect(tooLow(look, GRAPHICS, GRAPHIC)).toEqual([]);
    expect(buttonShows(look)).toBe(true);
  });

  it.each(LOOKS.filter(higher))('%s: lines show what is chosen and where a part ends', (look) => {
    expect(themeColor(look)('line-selected')).toBe('2px');
    expect(weakLines(look)).toEqual([]);
  });
});

describe('a chosen colour', () => {
  // Every mix of a few amounts of red, green and blue: greys, pale, dark and shining ones, black and white.
  const AMOUNTS = ['00', '24', '5d', '80', 'b9', 'e8', 'ff'];
  const chosen = AMOUNTS.flatMap(red => AMOUNTS.flatMap(green => AMOUNTS.map(blue => `#${red}${green}${blue}`)));
  const ready = READY_COLORS.map(({ color }) => color);

  it.each(LOOKS)('%s: every text can be read, and marks, edges and buttons stand out, whichever it is', (look) => {
    const low = [...ready, ...chosen].flatMap((color) => {
      const css = colorsCss(color);

      return [
        ...tooLow(look, WORDS, higher(look) ? AAA : AA, css),
        ...tooLow(look, WORDS.slice(0, 1), AAA, css),
        ...tooLow(look, GRAPHICS, GRAPHIC, css),
        ...(buttonShows(look, css) ? [] : ['a button is lost']),
        ...(higher(look) ? weakLines(look, css) : []),
      ].map(what => `${color}: ${what}`);
    });

    expect(low).toEqual([]);
  });

  it('is on the buttons and our bubbles as it is, but with higher contrast in a shade of it', () => {
    const css = colorsCss('#ffd60a');

    expect([Look.Light, Look.Dark].flatMap(look => ['fill-accent', 'mine-surface'].map(themeColor(look, css))))
      .toEqual(Array(4).fill('#ffd60a'));
    expect(themeColor(Look.Light, css)('text-on-accent')).toBe('#000000');
    expect(themeColor(Look.LightContrast, css)('fill-accent')).toBe(followingColors('#ffd60a')['--blue-90']);
  });

  it('gives white words to every ready colour', () => {
    expect(ready.filter(color => themeColor(Look.Light, colorsCss(color))('text-on-accent') !== '#ffffff')).toEqual([]);
  });

  it('leaves the maps, and what is red, green or amber, as they are', () => {
    const kept = themeNames(Look.Light).filter(name => /^--(map-|fill-(danger|success|online|waiting)|text-(danger|warn|ok)$)/.test(name));

    expect(kept.length).toBeGreaterThan(15);
    LOOKS.forEach(look => kept.map(name => name.slice(2)).forEach(name => (
      expect(themeColor(look, colorsCss('#ffd60a'))(name)).toBe(themeColor(look)(name)))));
  });

  // Or a colour just beside our own would change the whole app.
  it('gives our own colours back when it is our own', () => {
    const parts = (color: string) => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16));

    const far = Object.entries(followingColors(OWN_COLOR)).filter(([name, color]) => (
      parts(color).some((part, at) => Math.abs(part - parts(coreColors[name])[at]) > 6)));

    expect(coreColors['--blue-70']).toBe(OWN_COLOR);
    expect(far).toEqual([]);
    expect(Object.keys(coreColors).filter(name => FOLLOWING.test(name)).length)
      .toBe(Object.keys(followingColors(OWN_COLOR)).length + 2);
  });
});

describe('a forced palette (forced.css)', () => {
  const file = new URL('../../src/styles/forced.css', import.meta.url);
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const names = [...css.matchAll(/(--[\w-]+):\s*(\w+);/g)].map(([, name, value]) => ({ name, value }));
  const given = new Set(names.map(({ name }) => name));

  it('gives every name of a theme one of the system\'s colours, but for the map and shadows', () => {
    const kept = /^--(map|shadow)-|backdrop|surface-cover/;

    expect(themeNames(Look.Light).filter(name => !given.has(name) && !kept.test(name))).toEqual([]);
  });

  it('uses only the system\'s colours, words on a fill always the pair made for it', () => {
    const system = ['Canvas', 'CanvasText', 'Field', 'Highlight', 'HighlightText', 'Mark', 'GrayText', 'transparent'];

    expect(names.filter(({ name, value }) => !name.startsWith('--line-') && !system.includes(value))).toEqual([]);
    expect(names.filter(({ name }) => name.endsWith('on-fill')).map(({ value }) => value))
      .toEqual(['HighlightText', 'HighlightText']);
    expect(names.find(({ name }) => name === '--text-on-accent')?.value).toBe('HighlightText');
  });
});

describe('the real map', () => {
  const LABELS = {
    placeText: ['halo', 'land', 'park', 'water'],
    placeSoft: ['halo', 'land', 'park'],
    roadText: ['halo', 'road', 'minor', 'major', 'motorway'],
    poiText: ['halo', 'land', 'park', 'building'],
    transitText: ['halo', 'land'],
    waterText: ['halo', 'water'],
  } as const;

  it.each(LOOKS)('%s: every label can be read', (look) => {
    const colors = mapColors[look];
    const low = Object.entries(LABELS).flatMap(([label, backs]) => backs
      .map(back => [`${label} on ${back}`, contrast(colors[label as keyof typeof LABELS], colors[back])] as const)
      .filter(([, ratio]) => ratio < (higher(look) ? AAA : AA)));

    expect(low).toEqual([]);
  });
});

describe('the components\' styles', () => {
  const src = new URL('../../src/', import.meta.url);
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter(file => file.endsWith('.css') && !file.replaceAll('\\', '/').startsWith('styles/'));

  // Each line of them that breaks a rule, as "file: line".
  const breaking = (rule: RegExp) => files.flatMap(file => readFileSync(new URL(file, src), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter(line => rule.test(line))
    .map(line => `${file}: ${line.trim()}`));

  it('use the themes\' names, never a colour of their own or a core one', () => {
    expect(files.length).toBeGreaterThan(50);
    expect(breaking(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|\b(white|black)\b(?!-)|var\(--(gray|navy|violet|blue|green|amber|red)-/i)).toEqual([]);
  });

  // With higher contrast that shade is 1.6 to 1 at most.
  it('never show what is chosen by its shade alone: a line comes with it', () => {
    const rules = files.flatMap(file => [...readFileSync(new URL(file, src), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .map(([, selector, body]) => ({ file, selector: selector.trim(), body })));
    // With the keyboard on it, its outline is the line.
    const shaded = rules.filter(({ selector, body }) => /background: var\(--surface-selected\)/.test(body)
      && !selector.endsWith(':focus-visible'));

    const lined = ({ file, selector }: { file: string; selector: string }) => rules.some(rule => rule.file === file
      && rule.selector.split(/,\s*/)[0] === selector.split(/,\s*/)[0]
      && /(box-shadow|border-color):[^;]*var\(--stroke-(accent|selected)\)/.test(rule.body));

    expect(shaded.length).toBeGreaterThan(4);
    expect(shaded.filter(rule => !lined(rule)).map(({ file, selector }) => `${file}: ${selector}`)).toEqual([]);
  });

  it('use the sizes\' names for text and corners', () => {
    expect(breaking(/font-size:.*\dpx|border(-\w+)*-radius:.*[2-9]px/)).toEqual([]);
  });

  it('use only names there are', () => {
    const style = (file: string) => readFileSync(new URL(`styles/${file}`, src), 'utf8');

    const known = new Set(['colors.css', 'media.css', 'sizes.css', 'forced.css', 'themes/light.css']
      .flatMap(file => [...style(file).matchAll(/(--[\w-]+):/g)].map(([, name]) => name)));
    const unknown = files.flatMap((file) => {
      const css = readFileSync(new URL(file, src), 'utf8');
      const own = new Set([...css.matchAll(/(--[\w-]+):/g)].map(([, name]) => name));

      // One with a second value after a comma may be missing: it is set from code.
      return [...css.matchAll(/var\((--[\w-]+)\)/g)].map(([, name]) => name)
        .filter(name => !known.has(name) && !own.has(name))
        .map(name => `${file}: ${name}`);
    });

    // Set from code (PinBar, MessageText).
    expect(unknown.filter(name => !/--(shown|first|lines)$/.test(name))).toEqual([]);
  });
});
