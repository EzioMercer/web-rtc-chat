import { sendKept } from '../../../core/webrtc/sendKept.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { toTheirId } from '../../../core/chat/toTheirId.ts';

// Sends our whole reaction to message `id` ('' for none, see ReactSignal), naming the message as they know it. False
// if the connection isn't open.
export const sendReaction = (key: string, id: string, emoji: string) => sendKept(key, {
  t: ControlType.React,
  id: toTheirId(id),
  e: emoji,
});
