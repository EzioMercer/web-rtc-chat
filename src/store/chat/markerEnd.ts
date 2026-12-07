import type { Message } from '../../core/chat/types.ts';
import { MARKER_MARGIN_MS, RESEND_MS } from '../../core/webrtc/config.ts';

// When a marker for their deleted message can go: their last try (RESEND_MS after they wrote it) has passed. A live
// location's moves and stop need no marker: they only ever change a live location that is there.
export const markerEnd = (message: Message, now: number) => Math.max(message.at + RESEND_MS, now) + MARKER_MARGIN_MS;
