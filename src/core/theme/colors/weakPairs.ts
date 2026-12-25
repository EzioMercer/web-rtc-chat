import { Look } from '../types.ts';
import { HIGH_WORDS_CONTRAST, SHAPE_CONTRAST, WORDS_CONTRAST } from './config.ts';
import { contrast } from './contrast.ts';
import { MARK_PAIRS, WORD_PAIRS } from './pairs.ts';
import type { WeakPair } from './types.ts';

type Drawn = [red: number, green: number, blue: number, opacity: number];

const WHITE: Drawn = [1, 1, 1, 1];

// A see-through colour as it looks on another.
const over = ([red, green, blue, opacity]: Drawn, back: Drawn): Drawn => {
  const mixed = (part: number, under: number) => part * opacity + under * (1 - opacity);

  return [mixed(red, back[0]), mixed(green, back[1]), mixed(blue, back[2]), 1];
};

const hex = (color: Drawn) => `#${color.slice(0, 3)
  .map(part => Math.round(Math.min(1, Math.max(0, part)) * 255).toString(16).padStart(2, '0'))
  .join('')}`;

// What can't be read or seen well with the colours that are on the page now, in every theme, by the rules our own are
// made with. The browser says how it draws each: a name can lead to another, and a colour be written in many ways.
export const weakPairs = (): WeakPair[] => Object.values(Look).flatMap((look) => {
  const probe = document.body.appendChild(document.createElement('i'));
  const seen = new Map<string, Drawn>();

  probe.hidden = true;
  probe.dataset.theme = look;

  const drawn = (name: string) => {
    if (!seen.has(name)) {
      // Mixed with itself, any colour is told as "color(srgb 0.2 0.4 1 / 0.5)".
      probe.style.color = `color-mix(in srgb, var(--${name}), var(--${name}))`;

      const [, red, green, blue, , opacity] = getComputedStyle(probe).color.replace(')', '').split(' ')
        .map(part => parseFloat(part) || 0);

      seen.set(name, [red, green, blue, opacity ?? 1]);
    }

    return seen.get(name) ?? WHITE;
  };

  const page = over(drawn('surface-app'), WHITE);
  const higher = look === Look.LightContrast || look === Look.DarkContrast;

  const weak = [
    { pairs: WORD_PAIRS, least: higher ? HIGH_WORDS_CONTRAST : WORDS_CONTRAST },
    { pairs: MARK_PAIRS, least: SHAPE_CONTRAST },
  ].flatMap(({ pairs, least }) => pairs.flatMap(([front, backs]) => backs.map((back): WeakPair => {
    const under = over(drawn(back), page);

    return { look, front, back, ratio: contrast(hex(over(drawn(front), under)), hex(under)), least };
  }))).filter(({ ratio, least }) => ratio < least);

  probe.remove();

  return weak;
});
