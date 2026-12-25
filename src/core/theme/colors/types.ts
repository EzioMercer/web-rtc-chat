import type { Look } from '../types.ts';

// Red, green and blue as amounts of light, 0 to 1 (not as the bytes of a hex colour, which follow the eye).
export type Light = [red: number, green: number, blue: number];

// A colour as people see it: how light (0 to 1), how strong (0: grey) and which one of the rainbow, in degrees.
export type Oklch = { lightness: number; chroma: number; hue: number };

// Colours by the name they have in the styles ("--blue-70").
export type NamedColors = Record<string, string>;

// What a chosen colour or a colour file changes: the core colours, and names in one theme only. What isn't here is as
// in the app's own files.
export type ColorParts = { core: NamedColors; looks: Record<Look, NamedColors> };

// A colour that can't be told well enough from what it lies on in a theme: WCAG's contrast between the two, and the
// least it should be.
export type WeakPair = { look: Look; front: string; back: string; ratio: number; least: number };
