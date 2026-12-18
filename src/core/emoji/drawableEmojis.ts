import { canDrawEmoji } from './canDrawEmoji.ts';
import type { ListedEmoji } from './types.ts';

// An emoji that always draws: if even this one fails the test, the test is wrong here (a canvas made blank against
// fingerprinting, no colour emoji font to compare with), and every emoji is shown.
const SURE = '😀';

// Flags of countries (two regional letters) and of regions (a black flag with tags), which some systems draw as
// letters whatever their version: Windows.
const COUNTRY_FLAG = /^\p{Regional_Indicator}{2}$/u;
const REGION_FLAG = /\u{E007F}$/u;

// What decides whether a device draws an emoji: its kind of flag, else the emoji version that added it.
const kindOf = ([emoji, version]: ListedEmoji) => {
  if (COUNTRY_FLAG.test(emoji)) {
    return 'country flag';
  }

  return REGION_FLAG.test(emoji) ? 'region flag' : `version ${version}`;
};

let drawable: ((listed: ListedEmoji) => boolean) | null = null;

// Which of the listed emojis this device can draw: one of each kind is drawn once per page (the oldest versions
// always draw), and the others of its kind go by it.
export const drawableEmojis = (groups: ListedEmoji[][]): ((listed: ListedEmoji) => boolean) => {
  if (drawable) {
    return drawable;
  }

  if (!canDrawEmoji(SURE)) {
    drawable = () => true;

    return drawable;
  }

  const kinds = new Map<string, boolean>();

  for (const listed of groups.flat()) {
    const kind = kindOf(listed);

    if (!kinds.has(kind)) {
      kinds.set(kind, listed[1] <= 1 || canDrawEmoji(listed[0]));
    }
  }

  drawable = listed => kinds.get(kindOf(listed)) ?? true;

  return drawable;
};
