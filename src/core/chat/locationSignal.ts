import { replyField } from './replyField.ts';
import { type LocationMessage } from './types.ts';
import { ControlType, type LocationSignal } from '../webrtc/types.ts';
import { now } from '../time/now.ts';
import { forwardedField } from './forwardedField.ts';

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
