import { replyField } from '../../chat/replyField.ts';
import { type LocationMessage } from '../../../core/chat/types.ts';
import { ControlType, type LocationSignal } from '../../../core/webrtc/types.ts';
import { now } from '../../../core/time/now.ts';
import { forwardedField } from '../../../core/chat/forwardedField.ts';

// What we send of our location: its latest state, with how long a live one still runs.
export const locationSignal = (message: LocationMessage): LocationSignal => ({
  t: ControlType.Location,
  id: message.id,
  lat: message.lat,
  lng: message.lng,
  accuracy: message.accuracy,
  live: message.liveUntil === undefined ? undefined : Math.max(0, message.liveUntil - now()),
  ...(message.open ? { open: true } : {}),
  ...replyField(message),
  ...forwardedField(message),
});
