import type { Message } from '../../../core/chat/types.ts';
import { positions } from '../../../core/history/positions.ts';
import type { AppThunk } from '../../store.ts';
import { partlyLoaded } from './partlyLoaded.ts';
import type { ShelfEdge } from './types.ts';

// A loaded message of chat `key` as an end of what is drawn of a list, from which the rest of it can be read again;
// null when it can't: it isn't saved yet.
export const shelfEdge = (key: string, message: Message): AppThunk<ShelfEdge | null> => (dispatch) => {
  if (!dispatch(partlyLoaded(key))) {
    return { id: message.id, at: message.at, pos: null };
  }

  const pos = positions.get(key)?.get(message.id);

  return pos === undefined ? null : { id: message.id, at: message.at, pos };
};
