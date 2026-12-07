import { sessions } from './state.ts';

// The statistics of `key`'s connection in use, with the connection they came from (a call that moved has a new one,
// see store/thunks/move); null when there is none.
export const connectionStats = async (
  key: string,
): Promise<{ peer: RTCPeerConnection; report: RTCStatsReport } | null> => {
  const peer = sessions.get(key)?.peer;
  const report = await peer?.getStats();

  return peer && report ? { peer, report } : null;
};
