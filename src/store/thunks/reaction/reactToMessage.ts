import { canReact } from '../../../core/chat/canReact.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { messageReacted } from '../../chat/chatSlice.ts';
import { ChatReach } from '../../contacts/ChatReach.ts';
import { reachOf } from '../../contacts/reachOf.ts';
import type { AppThunk } from '../../store.ts';
import { findMessage } from '../chat/findMessage.ts';
import { connectContact } from '../contact/connectContact.ts';
import { sendReaction } from './sendReaction.ts';

// Sets our reaction to a message, replaces it or takes it away (`emoji` ''), see Reactions: it goes now if the
// connection is open, and whenever one opens until they confirm it. Only where it can be (see canReact, reachOf).
export const reactToMessage = (key: string, id: string, emoji: string): AppThunk => (dispatch, getState) => {
  const message = dispatch(findMessage(key, id));

  if (!message || !canReact(message) || reachOf(getState().contacts, key) !== ChatReach.Everyone) {
    return;
  }

  dispatch(messageReacted({ key, id, emoji }));

  if (!sendReaction(key, id, emoji) && key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }
};
