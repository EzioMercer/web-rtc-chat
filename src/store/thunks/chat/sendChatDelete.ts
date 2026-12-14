import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import type { AppThunk } from '../../store.ts';

// Sends our Delete chat for everyone that they haven't confirmed yet, if any: as a connection opens, before anything
// else, so a message we write after it is never deleted with it. Whether it went.
export const sendChatDelete = (key: string): AppThunk<boolean> => (_dispatch, getState) => {
  const request = getState().contacts.list.find(contact => contact.id === key)?.clearChat;

  return request !== undefined && sendControl(key, { t: ControlType.ChatDelete, id: request });
};
