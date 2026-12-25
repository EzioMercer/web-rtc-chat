import { BIG_STEP, LEAST_STEP, STEP, WORDS_CONTRAST } from './config.ts';
import { contrast } from './contrast.ts';
import { coreColors } from './coreColors.ts';
import { lightOf } from './lightOf.ts';
import { luminance } from './luminance.ts';
import { oklchOf } from './oklchOf.ts';
import { shade } from './shade.ts';
import type { NamedColors } from './types.ts';

const WHITE = '#ffffff';
const BLACK = '#000000';

// What stands on the chosen colour itself, as it is: the buttons, and our bubbles with all that is in them. The words
// are white or black: on any colour at least one of the two can be read (4.58 to 1).
export const exactColors = (chosen: string): NamedColors => {
  const words = contrast(chosen, WHITE) >= WORDS_CONTRAST ? WHITE : BLACK;
  const { chroma, hue } = oklchOf(chosen);
  const bright = luminance(lightOf(chosen));

  // A shade beside it, away from the words, where they are read even better. A colour with no room left there (nearly
  // black under white words, nearly white under black ones) goes a little towards them.
  const beside = (step: number) => {
    const [away, near] = words === WHITE
      ? [bright * (1 - step), bright + step / 8]
      : [bright + (1 - bright) * step, bright * (1 - step / 2)];

    return shade(Math.abs(away - bright) < LEAST_STEP ? near : away, chroma, hue);
  };

  const soft = beside(STEP);
  const strong = beside(BIG_STEP);

  // Red, amber and green words, where they can be read on it.
  const told = (name: string) => (
    [chosen, soft].every(back => contrast(coreColors[name], back) >= WORDS_CONTRAST) ? coreColors[name] : words
  );

  return {
    '--fill-accent': chosen,
    '--fill-accent-hover': soft,
    '--text-on-accent': words,
    '--mine-surface': chosen,
    '--mine-soft': soft,
    '--mine-hover': strong,
    '--mine-selected': strong,
    '--mine-stroke-accent': words,
    '--mine-control': words,
    '--mine-text': words,
    '--mine-text-soft': words,
    '--mine-text-accent': words,
    '--mine-text-danger': told(words === WHITE ? '--red-20' : '--red-90'),
    '--mine-text-warn': told(words === WHITE ? '--amber-20' : '--amber-90'),
    '--mine-text-ok': told(words === WHITE ? '--green-40' : '--green-90'),
    '--mine-fill': words,
    '--mine-text-on-fill': chosen,
    '--mine-track': strong,
    '--mine-lit': strong,
  };
};
