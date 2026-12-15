import type { AppThunk } from '../../store.ts';
import { deleteMessage } from './deleteMessage.ts';

// One message to delete, and whether it goes from their device too (see deleteMessage).
type Deleting = {
  id: string;
  everyone: boolean;
};

// Deletes several messages of chat `key` together (selected, see PickBar), one after another.
export const deleteMessages = (key: string, list: Deleting[]): AppThunk<Promise<void>> => async (dispatch) => {
  for (const { id, everyone } of list) {
    await dispatch(deleteMessage(key, id, everyone));
  }
};
