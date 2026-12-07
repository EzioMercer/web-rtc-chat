import { sessions } from './state.ts';

// What `key`'s contact sends in a call (their voice and video), if anything.
export const remoteStreamOf = (key: string | null): MediaStream | null => (
  key ? sessions.get(key)?.remoteStream ?? null : null
);
