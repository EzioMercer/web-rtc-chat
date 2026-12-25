import { Look } from '../types.ts';

// WCAG 2.2: words against what they stand on (AA; AAA in the themes with higher contrast), and a shape against what is
// around it.
export const WORDS_CONTRAST = 4.5;
export const HIGH_WORDS_CONTRAST = 7;
export const SHAPE_CONTRAST = 3;

// A chosen colour makes ours at most this much stronger: a very strong one would have the pale shades shine too.
export const MOST_STRENGTH = 1.4;

// The core colours that follow the chosen one: its own shades, and the greys and quiet surfaces, tinted with it.
export const FOLLOWING = /^--(blue|gray|navy|violet)-/;

// The buttons' and our bubbles' shades beside the chosen colour, by how much light they lose or gain: a hover or a box
// in a bubble, and what is hovered or chosen in that.
export const STEP = 0.2;
export const BIG_STEP = 0.35;

// Two lights closer than this can't be told apart.
export const LEAST_STEP = 0.012;

// What a button's own colour is measured against, in the light and in the dark theme: --surface-panel's.
export const PANELS = [
  [Look.Light, '--gray-0'],
  [Look.Dark, '--gray-95'],
] as const;

// What a theme has besides colours: not in a colour file.
export const NOT_COLORS = /^--(shadow|line)-/;

// The most a colour file may have, in bytes: ours with every name is about 20 KB.
export const MOST_FILE_BYTES = 256 * 1024;

// The name a colour file is saved under.
export const COLOR_FILE_NAME = 'p2p-chat-colours.css';
