import type { PinChange } from '../../../core/chat/types.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { toTheirId } from '../../chat/toTheirId.ts';

// Sends one change of the shared pins (see PinSignal), naming the message as they know it. False if the connection
// isn't open.
export const sendPinChange = (key: string, { id, on }: PinChange) => sendControl(key, {
  t: on ? ControlType.Pin : ControlType.Unpin,
  id: toTheirId(id),
});
