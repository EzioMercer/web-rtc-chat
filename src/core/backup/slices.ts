// `list` cut into parts of at most `count`.
export const slices = <T>(list: T[], count: number): T[][] => Array.from(
  { length: Math.ceil(list.length / count) },
  (_, i) => list.slice(i * count, (i + 1) * count),
);
