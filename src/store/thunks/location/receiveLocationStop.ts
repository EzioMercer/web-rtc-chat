import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { AckOf, ControlType, type LocationStopSignal } from '../../../core/webrtc/types.ts';
import { locationChanged } from '../../chat/chatSlice.ts';
import { peerMessageId } from '../../../core/chat/peerMessageId.ts';
import type { AppThunk } from '../../store.ts';
import { runningPeerLocation } from './runningPeerLocation.ts';
import { now } from '../../../core/time/now.ts';

// They stopped their live location early: it ends at its last place. Always confirmed (a copy, or the stop of one we
// deleted or never got, too), so they stop sending it; only their running live location changes.
export const receiveLocationStop = (key: string, signal: LocationStopSignal): AppThunk => (dispatch) => {
  const ours = peerMessageId(signal.id);

  if (!ours) {
    return;
  }

  sendControl(key, { t: ControlType.Ack, id: signal.id, of: AckOf.Stop });

  if (!dispatch(runningPeerLocation(key, ours))) {
    return;
  }

  const time = now();

  dispatch(locationChanged({
    key,
    id: ours,
    change: { lat: signal.lat, lng: signal.lng, accuracy: signal.accuracy, updatedAt: time, liveUntil: time },
  }));
};
