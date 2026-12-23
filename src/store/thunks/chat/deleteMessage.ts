import type { AppThunk } from '../../store.ts';
import { deleteMessages } from './deleteMessages.ts';

// Deletes one message of chat `key` on this device, and with `everyone` on theirs too (see deleteLoadedMessage).
export const deleteMessage = (key: string, id: string, everyone = false): AppThunk<Promise<void>> => dispatch => (
  dispatch(deleteMessages(key, [{ id, everyone }]))
);
