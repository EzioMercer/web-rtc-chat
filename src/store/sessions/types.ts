import type { TextRef } from '../../core/i18n/types.ts';
import type { SessionRoute } from '../../core/webrtc/SessionRoute.ts';

// idle: never tried. connecting: asking through relays / setting up. connected: direct link is open.
// offline: no answer, or the link closed.
export enum SessionStatus {
  Idle,
  Connecting,
  Connected,
  Offline,
}

export type SessionsState = {
  status: Record<string, SessionStatus>;
  // What is happening, or why the last attempt failed, in words for the user.
  detail: Record<string, TextRef | null>;
  // Recent connection steps, with times, for troubleshooting. Memory only.
  log: Record<string, string[]>;
  // How the open connection travels: straight between the devices, or through the TURN relay.
  route: Record<string, SessionRoute>;
};
