import { ControlType, type PinSignal } from '../webrtc/types.ts';
import { toTheirId } from './toTheirId.ts';
import type { PinChange } from './types.ts';

// What we say of a change of the shared pins (see Pins), naming the message as they know it.
export const pinSignal = ({ id, on }: PinChange): PinSignal => ({
  t: on ? ControlType.Pin : ControlType.Unpin,
  id: toTheirId(id),
});
