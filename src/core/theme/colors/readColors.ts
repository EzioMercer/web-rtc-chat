import { Look } from '../types.ts';
import { coreColors } from './coreColors.ts';
import { eachLook } from './eachLook.ts';
import { isColorValue } from './isColorValue.ts';
import { themeColors } from './themeColors.ts';
import type { ColorParts, NamedColors } from './types.ts';

// The part for every theme.
const ALL = ':root';

const isCore = (name: string) => Object.hasOwn(coreColors, name);

const isKnown = (name: string) => isCore(name) || Object.hasOwn(themeColors[Look.Light], name);

// Only what is another colour than ours, so what we improve later in the others still comes.
const changed = (colors: NamedColors, own: NamedColors) => Object.fromEntries(
  Object.entries(colors).filter(([name, color]) => color.toLowerCase() !== own[name].toLowerCase()),
);

// The parts of the file a rule is: those its selector names (":root", "[data-theme='dark']").
const placesOf = (selector: string) => {
  const names = selector.split(',').map(one => /^(?:html|:root)?\[data-theme="([\w-]+)"\]$/.exec(one.trim())?.[1] ?? one.trim());

  return [ALL, ...Object.values(Look)].filter(place => names.includes(place));
};

// The colours in a colour file (see writeColors): CSS that names the core colours and the themes' own. The browser
// reads it into a sheet of its own that is never put on the page, and only colours we know are taken from it, by name;
// the rest of the file does nothing. `skipped`: the names it gives a part of ours that we don't know, or not a colour.
// Null: nothing of ours in it.
export const readColors = (text: string): { parts: ColorParts; skipped: string[] } | null => {
  const sheet = new CSSStyleSheet();
  const found: Record<string, NamedColors> = { [ALL]: {}, ...eachLook(() => ({})) };
  const skipped = new Set<string>();
  let known = false;

  sheet.replaceSync(text);

  for (const rule of sheet.cssRules) {
    const places = rule instanceof CSSStyleRule ? placesOf(rule.selectorText) : [];

    if (rule instanceof CSSStyleRule && places.length) {
      [...rule.style].filter(name => name.startsWith('--')).forEach((name) => {
        const value = rule.style.getPropertyValue(name)
          .replace(/\/\*[\s\S]*?\*\//g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        known ||= isKnown(name);

        // A core colour is one itself: only the themes' names say which core colour they are.
        if (isKnown(name) && isColorValue(value, !isCore(name))) {
          places.forEach((place) => {
            found[place][name] = value;
          });
        } else {
          skipped.add(name);
        }
      });
    }
  }

  if (!known) {
    return null;
  }

  const inAll = (core: boolean) => (
    Object.fromEntries(Object.entries(found[ALL]).filter(([name]) => isCore(name) === core)));

  const core = inAll(true);

  return {
    parts: {
      core: changed(core, coreColors),
      // A theme's name in the part for every theme is for each that doesn't say it itself, as in any CSS.
      looks: eachLook(look => (
        changed({ ...inAll(false), ...found[look] }, { ...coreColors, ...core, ...themeColors[look] }))),
    },
    skipped: [...skipped],
  };
};
