import { canReact } from '../../../core/chat/canReact.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { messageReacted } from '../../chat/chatSlice.ts';
import { isBlocked } from '../../contacts/isBlocked.ts';
import type { AppThunk } from '../../store.ts';
import { findMessage } from '../chat/findMessage.ts';
import { connectContact } from '../contact/connectContact.ts';
import { sendReaction } from './sendReaction.ts';

// Sets our reaction to a message, replaces it or takes it away (`emoji` ''), see Reactions: it goes now if the
// connection is open, and whenever one opens until they confirm it. Only where it can be (see canReact; not to a
// blocked contact).
export const reactToMessage = (key: string, id: string, emoji: string): AppThunk => (dispatch, getState) => {
  const message = dispatch(findMessage(key, id));

  if (!message || !canReact(message) || isBlocked(getState().contacts, key)) {
    return;
  }

  dispatch(messageReacted({ key, id, emoji }));

  if (!sendReaction(key, id, emoji) && key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }
};
