import { now } from '../time/now.ts';

// "2026-11-19" for today (UTC), or for the day it is `shift` ms from now.
export const utcDay = (shift = 0): string => new Date(now() + shift).toISOString().slice(0, 10);
