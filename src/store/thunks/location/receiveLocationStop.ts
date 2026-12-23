import type { LocationStopSignal } from '../../../core/webrtc/types.ts';
import { locationChanged } from '../../chat/chatSlice.ts';
import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import type { AppThunk } from '../../store.ts';
import { runningPeerLocation } from './runningPeerLocation.ts';
import { now } from '../../../core/time/now.ts';

// They stopped their live location early: it ends at its last place. Only their running live location changes: not a
// copy, or the stop of one we deleted or never got.
export const receiveLocationStop = (key: string, signal: LocationStopSignal): AppThunk => (dispatch) => {
  const ours = peerMessageId(signal.id);

  if (!ours || !dispatch(runningPeerLocation(key, ours))) {
    return;
  }

  const time = now();

  dispatch(locationChanged({
    key,
    id: ours,
    change: { lat: signal.lat, lng: signal.lng, accuracy: signal.accuracy, updatedAt: time, liveUntil: time },
  }));
};
