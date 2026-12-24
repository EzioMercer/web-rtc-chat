import { chatOf } from '../../../core/chat/chatOf.ts';
import { isBlocked } from '../../contacts/isBlocked.ts';
import type { AppThunk } from '../../store.ts';
import { seenSignals } from '../../../core/chat/seenSignals.ts';
import { sendSignals } from '../chat/sendSignals.ts';

// Tells chat `key`'s contact which of their messages were seen since `before` (its list then, see Chat.telling);
// the others there were sent already. A blocked contact is told nothing until unblocked and connected again.
export const tellSince = (key: string, before: string[]): AppThunk => (dispatch, getState) => {
  const { chat, contacts } = getState();
  const known = new Set(before);
  const ids = chatOf(chat, key).telling.filter(id => !known.has(id));

  if (!isBlocked(contacts, key)) {
    dispatch(sendSignals(key, seenSignals(ids)));
  }
};
