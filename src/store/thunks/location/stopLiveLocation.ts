import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { locationChanged } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { findOurLocation } from './findOurLocation.ts';
import { stopLiveWatch } from './stopLiveWatch.ts';
import { now } from '../../../core/time/now.ts';

// We stop sharing live location `id` before its time is up; it stays where it was last. They are told with a stop,
// sent again until they confirm it (see sendPending), or until it would have ended anyway: then their side ends it
// by itself.
export const stopLiveLocation = (key: string, id: string): AppThunk => (dispatch) => {
  const message = dispatch(findOurLocation(key, id));
  const time = now();

  stopLiveWatch(id);

  if (message?.liveUntil === undefined || message.liveUntil <= time) {
    return;
  }

  dispatch(locationChanged({ key, id, change: { liveUntil: time, updatedAt: time, stopUntil: message.liveUntil } }));
  sendControl(key, { t: ControlType.LocationStop, id, lat: message.lat, lng: message.lng, accuracy: message.accuracy });
};
