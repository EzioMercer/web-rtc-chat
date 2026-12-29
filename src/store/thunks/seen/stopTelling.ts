import { Permission } from '../../../core/privacy/types.ts';
import { tellingDropped } from '../../chat/chatSlice.ts';
import { contactMay } from '../../privacy/contactMay.ts';
import type { AppThunk } from '../../store.ts';

// Whoever isn't told any more which of their messages we have seen isn't told of those still waiting either (see
// Chat.telling), also not once they are told again.
export const stopTelling = (): AppThunk => (dispatch, getState) => {
  const state = getState();
  const keys = Object.keys(state.chat)
    .filter(key => state.chat[key].telling.length && !contactMay(state, key, Permission.ReadMarks));

  if (keys.length) {
    dispatch(tellingDropped(keys));
  }
};
