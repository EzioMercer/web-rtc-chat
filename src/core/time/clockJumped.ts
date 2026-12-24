import { clockDrift } from './clockDrift.ts';
import { JUMP_MS } from './config.ts';

// Whether the device clock jumped since it was `drift` ahead of the stopwatch (see clockDrift): how much time really
// passed since then isn't known.
export const clockJumped = (drift: number): boolean => Math.abs(clockDrift() - drift) > JUMP_MS;
