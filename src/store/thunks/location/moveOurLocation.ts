import { LIVE_OPEN_MS } from '../../../core/location/config.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { locationChanged } from '../../chat/chatSlice.ts';
import type { GeoPoint } from '../../../core/chat/types.ts';
import type { AppThunk } from '../../store.ts';
import { findOurLocation } from './findOurLocation.ts';

// Our live location `id` is at `point` now (it moved, or "still here"); one shared until it is stopped runs on
// (LIVE_OPEN_MS). Once its start is confirmed the place goes as a move: no ack, and a lost one is simply replaced by
// the next. Before that only the start is sent, in its latest state (see sendPending).
export const moveOurLocation = (key: string, id: string, point: GeoPoint): AppThunk => (dispatch) => {
  const before = dispatch(findOurLocation(key, id));
  const now = Date.now();

  if (!before) {
    return;
  }

  dispatch(locationChanged({
    key,
    id,
    change: { ...point, updatedAt: now, ...(before.open ? { liveUntil: now + LIVE_OPEN_MS } : {}) },
  }));

  if (!before.pending) {
    sendControl(key, { t: ControlType.LocationMove, id, lat: point.lat, lng: point.lng, accuracy: point.accuracy });
  }
};
