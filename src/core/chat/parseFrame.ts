import { MAX_FRAME_PX } from './config.ts';
import type { Frame } from './types.ts';

const isSide = (value: unknown): value is number => Number.isSafeInteger(value)
  && (value as number) >= 1 && (value as number) <= MAX_FRAME_PX;

// A picture's or video's size as the other side or a backup says it (see Frame): two whole numbers, neither absurd.
// Anything else is dropped, and its place in the chat is made once it is shown.
export const parseFrame = (value: unknown): Frame | undefined => {
  const { width, height } = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;

  return isSide(width) && isSide(height) ? { width, height } : undefined;
};
