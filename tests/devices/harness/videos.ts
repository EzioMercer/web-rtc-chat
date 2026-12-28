import type { Outlook } from '../../../src/core/media/smaller/Outlook.ts';

// How a device makes videos smaller (see standins/startVideoWorker).
export type Film = {
  // How long one takes.
  ms: number;
  // What becomes of every video there.
  outlook: Outlook;
  // This many of the next tries break halfway.
  breaks: number;
};

const PIECE = 1024 * 1024;

// What every video becomes: two pieces.
export const SMALL_VIDEO = { size: PIECE + 5_000, mime: 'video/mp4', frame: { width: 1280, height: 720 } };
