import { MessageKind } from '../../../core/chat/types.ts';
import type { AppThunk } from '../../store.ts';
import { loadMessages } from '../pages/loadMessages.ts';
import { deleteLoadedMessage } from './deleteLoadedMessage.ts';
import { findMessage } from './findMessage.ts';

// One message to delete, and whether it goes from their device too (see deleteLoadedMessage).
type Deleting = {
  id: string;
  everyone: boolean;
};

// Deletes messages of chat `key` together (one, or those selected, see PickBar). What answers them and what they answer
// is read first if it isn't loaded, as it forgets them; then they all go in one step, and what the other side is told
// about them in one batch (see sendKept).
export const deleteMessages = (key: string, list: Deleting[]): AppThunk<Promise<void>> => async (dispatch) => {
  const linked = list.flatMap(({ id }) => {
    const message = dispatch(findMessage(key, id));

    return message && message.kind !== MessageKind.Deleted ? [...message.replies ?? [], message.replyTo] : [];
  });

  await dispatch(loadMessages(key, linked));
  list.forEach(({ id, everyone }) => dispatch(deleteLoadedMessage(key, id, everyone)));
};
