import { type CallState, CallStatus } from './types.ts';

// Whether there is a video of theirs to see now: their camera or their screen, in a call that was answered.
export const theirVideo = ({ status, remoteCam, remoteScreen }: CallState): boolean => (
  status === CallStatus.Active && (remoteCam || remoteScreen)
);
