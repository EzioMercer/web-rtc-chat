import type { Tries } from '../../../core/webrtc/retryPause.ts';

// Contact id -> our tries to connect since we were last connected to them (none: the next one needn't wait).
export const tries = new Map<string, Tries>();
