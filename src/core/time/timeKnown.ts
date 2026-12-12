import { clockState } from './clockState.ts';

// Whether now() is the world's time (checked on this page since the last jump), not the device clock standing in.
export const timeKnown = (): boolean => clockState.world !== null;
