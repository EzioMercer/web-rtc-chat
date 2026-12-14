import { nanoid } from '@reduxjs/toolkit';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { blockedSet, chatClearAsked } from '../../contacts/contactsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { endCall } from '../call/endCall.ts';
import { connectContact } from '../contact/connectContact.ts';
import { removeChat } from './removeChat.ts';

// Delete chat for everyone: the chat goes here at once (see removeChat), and from their device too, theirs and ours.
// They are told now if connected, else whenever a connection opens, before anything else, until they confirm it (see
// Contact.clearChat). `block`: Block and delete chat for everyone: they are blocked at once (a call with them ends),
// but still reached for this alone until they confirm it; then the connection closes (see chatDeleteConfirmed).
export const deleteChatForEveryone = (id: string, block = false): AppThunk => (dispatch, getState) => {
  const request = nanoid();

  // First: its note goes with the chat.
  if (block && getState().call.key === id) {
    dispatch(endCall('notice.callEnded'));
  }

  dispatch(removeChat(id));
  dispatch(chatClearAsked({ id, request }));

  if (block) {
    dispatch(blockedSet({ id, blocked: true }));
  }

  if (!sendControl(id, { t: ControlType.ChatDelete, id: request })) {
    void dispatch(connectContact(id));
  }
};
