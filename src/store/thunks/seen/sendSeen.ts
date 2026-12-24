import { MAX_SEEN_IDS } from '../../../core/webrtc/config.ts';
import { sendKept } from '../../../core/webrtc/sendKept.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { toTheirId } from '../../../core/chat/toTheirId.ts';

// Tells them we have seen these messages of theirs in chat `key` (our ids; see SeenSignal), named as they know them, if
// the connection is open. They stay to be told until that is confirmed (see ChatState.telling).
export const sendSeen = (key: string, ids: string[]) => {
  for (let i = 0; i < ids.length; i += MAX_SEEN_IDS) {
    sendKept(key, { t: ControlType.Seen, ids: ids.slice(i, i + MAX_SEEN_IDS).map(toTheirId) });
  }
};
