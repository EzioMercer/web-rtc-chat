import { LIVE_HEARTBEAT_MS, LIVE_MIN_GAP_MS, LIVE_MOVE_M, LIVE_OPEN_MS } from '../../../core/location/config.ts';
import { distanceMeters } from '../../../core/location/distanceMeters.ts';
import { liveWatches } from '../../../core/location/liveWatches.ts';
import { toGeoPoint } from '../../../core/location/toGeoPoint.ts';
import { type GeoPoint, MessageKind, MessageAuthor } from '../../../core/chat/types.ts';
import { waitingMessages } from '../../chat/waitingMessages.ts';
import type { AppThunk } from '../../store.ts';
import { findOurLocation } from './findOurLocation.ts';
import { moveOurLocation } from './moveOurLocation.ts';
import { sendLocation } from './sendLocation.ts';
import { stopLiveLocation } from './stopLiveLocation.ts';
import { stopLiveWatch } from './stopLiveWatch.ts';
import { now } from '../../../core/time/now.ts';
import { chatOf } from '../../../core/chat/chatOf.ts';

// Shares our location live in conversation `key` for `duration` ms (null: until it is stopped), starting at `point`.
// It follows the device's position while the app is open: a move goes once it moved LIVE_MOVE_M, and every
// LIVE_HEARTBEAT_MS while it stays put (see moveOurLocation). One live location per chat: an earlier one stops.
export const startLiveLocation = (key: string, point: GeoPoint, duration: number | null): AppThunk<boolean> => (
  dispatch,
  getState,
) => {
  // A running one is on the waiting list (see needsCare).
  waitingMessages(chatOf(getState().chat, key)).forEach((message) => {
    if (message.kind === MessageKind.Location && message.from === MessageAuthor.Me && message.liveUntil !== undefined) {
      dispatch(stopLiveLocation(key, message.id));
    }
  });

  const open = duration === null;
  const id = dispatch(sendLocation(key, point, { liveFor: duration ?? LIVE_OPEN_MS, open }));

  if (!id) {
    return false;
  }

  let sent = point;
  let sentAt = performance.now();
  let latest = point;
  // A move that came too soon after the last send goes out once LIVE_MIN_GAP_MS has passed.
  let held: number | null = null;

  // Still ours, still running? Otherwise the watch ends (the chat may have been cleared meanwhile).
  const running = () => {
    const message = dispatch(findOurLocation(key, id));

    if (!message?.liveUntil || message.liveUntil <= now()) {
      stopLiveWatch(id);

      return false;
    }

    return true;
  };

  const send = () => {
    if (held !== null) {
      window.clearTimeout(held);
      held = null;
    }

    sent = latest;
    sentAt = performance.now();
    dispatch(moveOurLocation(key, id, latest));
  };

  const moved = (position: GeolocationPosition) => {
    latest = toGeoPoint(position);

    if (!running() || distanceMeters(sent, latest) < LIVE_MOVE_M) {
      return;
    }

    const wait = LIVE_MIN_GAP_MS - (performance.now() - sentAt);

    if (wait <= 0) {
      send();
    } else {
      held ??= window.setTimeout(() => running() && send(), wait);
    }
  };

  const failed = (err: GeolocationPositionError) => {
    // Access taken away: it can't go on. (Timeouts and lost signal just wait for the next position.)
    if (err.code === err.PERMISSION_DENIED) {
      dispatch(stopLiveLocation(key, id));
    }
  };

  const watch = navigator.geolocation.watchPosition(moved, failed, { enableHighAccuracy: true, maximumAge: 5_000 });

  const timer = window.setInterval(() => {
    if (running() && performance.now() - sentAt >= LIVE_HEARTBEAT_MS - 1_000) {
      send();
    }
  }, LIVE_HEARTBEAT_MS);

  liveWatches.set(id, { key, watch, timer });

  return true;
};
