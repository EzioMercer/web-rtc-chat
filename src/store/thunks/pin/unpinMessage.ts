import { messageUnpinned } from '../../chat/chatSlice.ts';
import { ChatReach } from '../../contacts/ChatReach.ts';
import { reachOf } from '../../contacts/reachOf.ts';
import type { AppThunk } from '../../store.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { sendChange } from '../chat/sendChange.ts';

// Unpins a message here (from both lists, see Pins); `everyone`: from their shared list too, told now if the
// connection is open and whenever one opens until they confirm it (where anything is, see reachOf).
export const unpinMessage = (key: string, id: string, everyone: boolean): AppThunk => (dispatch, getState) => {
  const tell = everyone && reachOf(getState().contacts, key) === ChatReach.Everyone;

  dispatch(messageUnpinned({ key, id, everyone: tell }));

  if (tell) {
    dispatch(sendChange(key, id, ControlType.Unpin));
  }
};
