import { MAX_SEEN_IDS } from '../webrtc/config.ts';
import { ControlType, type SeenSignal } from '../webrtc/types.ts';
import { toTheirId } from './toTheirId.ts';

// What we say of these messages of theirs that we have seen (our ids; see SeenSignal), named as they know them.
export const seenSignals = (ids: string[]): SeenSignal[] => (
  Array.from({ length: Math.ceil(ids.length / MAX_SEEN_IDS) }, (_, i) => ({
    t: ControlType.Seen,
    ids: ids.slice(i * MAX_SEEN_IDS, (i + 1) * MAX_SEEN_IDS).map(toTheirId),
  }))
);
