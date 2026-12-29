import { GROUP_POINTS, LAST_GROUP } from './config.ts';

// The group a message found belongs to by its points (see config): 0 is the best.
export const groupOf = (points: number): number => (
  points === 0 ? 0 : Math.min(1 + Math.floor(points / GROUP_POINTS), LAST_GROUP)
);
