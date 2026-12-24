import type { AppThunk } from '../../store.ts';
import { markChatsRead } from '../seen/markChatsRead.ts';
import { isUnread } from '../../chat/isUnread.ts';

// Every chat loses its count and dot, and each contact is told we have seen their messages (see markChatsRead).
export const markAllChatsRead = (): AppThunk => (dispatch, getState) => {
  dispatch(markChatsRead(Object.entries(getState().chat).filter(([, chat]) => isUnread(chat)).map(([key]) => key)));
};
