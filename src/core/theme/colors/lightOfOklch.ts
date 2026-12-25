import type { Light, Oklch } from './types.ts';

// Back from oklchOf, as amounts of light: under 0 or over 1 when no screen can show the colour.
export const lightOfOklch = ({ lightness, chroma, hue }: Oklch): Light => {
  const greenRed = chroma * Math.cos(hue * Math.PI / 180);
  const blueYellow = chroma * Math.sin(hue * Math.PI / 180);
  const long = (lightness + 0.3963377774 * greenRed + 0.2158037573 * blueYellow) ** 3;
  const medium = (lightness - 0.1055613458 * greenRed - 0.0638541728 * blueYellow) ** 3;
  const short = (lightness - 0.0894841775 * greenRed - 1.291485548 * blueYellow) ** 3;

  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
};
