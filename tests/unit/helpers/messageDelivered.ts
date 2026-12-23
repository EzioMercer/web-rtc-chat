import { ControlType } from '../../../src/core/webrtc/types.ts';
import { changesDelivered } from '../../../src/store/chat/chatSlice.ts';

// They confirmed the batch our message `id` went in (a text, or a location: both are taken off the same way).
export const messageDelivered = ({ key, id }: { key: string; id: string }) => changesDelivered({
  key,
  signals: [{ t: ControlType.Text, id, text: id }],
});
