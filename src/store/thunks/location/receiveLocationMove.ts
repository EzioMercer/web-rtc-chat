import { LIVE_OPEN_MS } from '../../../core/location/config.ts';
import { validPoint } from '../../../core/location/validPoint.ts';
import type { LocationMoveSignal } from '../../../core/webrtc/types.ts';
import { locationChanged } from '../../chat/chatSlice.ts';
import { peerMessageId } from '../../chat/peerMessageId.ts';
import type { AppThunk } from '../../store.ts';
import { runningPeerLocation } from './runningPeerLocation.ts';

// Their live location's new place (not confirmed: the next one replaces a lost one). One shared until it is stopped
// runs on (LIVE_OPEN_MS); one with a set time keeps its end. Anything but their running live location is ignored.
export const receiveLocationMove = (key: string, signal: Partial<LocationMoveSignal>): AppThunk => (dispatch) => {
  const ours = peerMessageId(signal.id);
  const location = ours ? dispatch(runningPeerLocation(key, ours)) : undefined;
  const now = Date.now();

  if (!ours || !location || !validPoint(signal)) {
    return;
  }

  dispatch(locationChanged({
    key,
    id: ours,
    change: {
      lat: signal.lat,
      lng: signal.lng,
      accuracy: signal.accuracy,
      updatedAt: now,
      ...(location.open ? { liveUntil: now + LIVE_OPEN_MS } : {}),
    },
  }));
};
