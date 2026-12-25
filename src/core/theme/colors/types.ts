// Red, green and blue as amounts of light, 0 to 1 (not as the bytes of a hex colour, which follow the eye).
export type Light = [red: number, green: number, blue: number];

// A colour as people see it: how light (0 to 1), how strong (0: grey) and which one of the rainbow, in degrees.
export type Oklch = { lightness: number; chroma: number; hue: number };

// Colours by the name they have in the styles ("--blue-70").
export type NamedColors = Record<string, string>;
