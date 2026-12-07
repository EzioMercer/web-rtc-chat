import { overRelayLimit } from './overRelayLimit.ts';
import { sessions } from './state.ts';

// Whether `size` bytes are too many for `key`'s connection right now (see overRelayLimit).
export const overRelayLimitFor = (key: string, size: number) => overRelayLimit(sessions.get(key), size);
