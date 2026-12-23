import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { isBlocked } from '../../contacts/isBlocked.ts';
import type { AppThunk } from '../../store.ts';
import { toTheirId } from '../../chat/toTheirId.ts';

// Tells them how far we have seen their messages in chat `key` (see SeenSignal), naming the message as they know it,
// if the connection is open. A blocked contact is told nothing.
export const tellSeen = (key: string): AppThunk => (_dispatch, getState) => {
  const { chat, contacts } = getState();
  const mine = chat.seen[key]?.mine;

  if (mine !== undefined && !isBlocked(contacts, key)) {
    sendControl(key, { t: ControlType.Seen, id: toTheirId(mine) });
  }
};
