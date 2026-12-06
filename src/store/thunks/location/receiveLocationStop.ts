import { validPoint } from '../../../core/location/validPoint.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType, type LocationStopSignal } from '../../../core/webrtc/types.ts';
import { locationChanged } from '../../chat/chatSlice.ts';
import { peerMessageId } from '../../chat/peerMessageId.ts';
import type { AppThunk } from '../../store.ts';
import { runningPeerLocation } from './runningPeerLocation.ts';

// They stopped their live location early: it ends at its last place. Always confirmed (a copy, or the stop of one we
// deleted or never got, too), so they stop sending it; only their running live location changes.
export const receiveLocationStop = (key: string, signal: Partial<LocationStopSignal>): AppThunk => (dispatch) => {
  const ours = peerMessageId(signal.id);

  if (!ours || typeof signal.id !== 'string' || !validPoint(signal)) {
    return;
  }

  sendControl(key, { t: ControlType.Ack, id: signal.id, stop: true });

  if (!dispatch(runningPeerLocation(key, ours))) {
    return;
  }

  const now = Date.now();

  dispatch(locationChanged({
    key,
    id: ours,
    change: { lat: signal.lat, lng: signal.lng, accuracy: signal.accuracy, updatedAt: now, liveUntil: now },
  }));
};
