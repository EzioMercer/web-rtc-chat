import { placedMessages } from '../../../core/history/placedMessages.ts';
import type { MessageRow } from '../../../core/storage/engineTypes.ts';
import type { AppThunk } from '../../store.ts';
import { readSaved } from './readSaved.ts';

// Reads messages on a list of chat `key` from the saved data with `read` and puts each on its own among the loaded ones
// (see Chat.gaps), however far apart they are in the chat. Resolves to the rows read.
export const readShelf = (key: string, read: () => Promise<MessageRow[]>): AppThunk<Promise<MessageRow[]>> =>
  async (dispatch) => {
    const found: MessageRow[] = [];

    await dispatch(readSaved(key, async () => {
      found.push(...await read());

      return placedMessages(found).map(row => ({ rows: [row] }));
    }));

    return found;
  }
;
