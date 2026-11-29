import type { TextRef } from '../i18n/types.ts';

// "2 local, 1 public, 0 relayed" for the network addresses (ICE candidates) in a session description, for the user
// (the connection log uses describeCandidates).
export const candidateSummary = (sdp: string | undefined): TextRef => {
  const types = (sdp ?? '').split(/\r?\n/)
    .filter(line => line.startsWith('a=candidate:'))
    .map(line => / typ (\w+)/.exec(line)?.[1] ?? '');

  const count = (...names: string[]) => types.filter(type => names.includes(type)).length;

  return {
    key: 'connect.candidates',
    values: { local: count('host'), public: count('srflx', 'prflx'), relayed: count('relay') },
  };
};
