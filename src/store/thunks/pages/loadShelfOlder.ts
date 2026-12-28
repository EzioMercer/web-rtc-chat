import type { Shelf } from '../../../core/chat/Shelf.ts';
import { PAGE_MESSAGES } from '../../../core/history/config.ts';
import { data } from '../../../core/storage/data.ts';
import { shelfFrom } from '../../chat/shelfFrom.ts';
import { shelfMessages } from '../../chat/shelfMessages.ts';
import type { AppThunk } from '../../store.ts';
import { partlyLoaded } from './partlyLoaded.ts';
import { readShelf } from './readShelf.ts';
import type { ShelfEdge } from './types.ts';

// Loads the page of list `shelf` of chat `key` before `edge` (null: its newest messages). Resolves to the older end
// of what is read now, or null once nothing on the list is older.
export const loadShelfOlder = (
  key: string,
  shelf: Shelf,
  edge: ShelfEdge | null,
): AppThunk<Promise<ShelfEdge | null>> => async (dispatch, getState) => {
  if (dispatch(partlyLoaded(key))) {
    const rows = await dispatch(readShelf(key, () => data.shelfBefore(key, shelf, edge?.pos ?? null, PAGE_MESSAGES)));

    return rows.length < PAGE_MESSAGES ? null : { id: rows[0].id, at: rows[0].at, pos: rows[0].pos };
  }

  const loaded = shelfMessages(getState().chat, key, shelf);
  const from = (edge ? shelfFrom(loaded, edge) : loaded.length) - PAGE_MESSAGES;

  return from <= 0 ? null : { id: loaded[from].id, at: loaded[from].at, pos: null };
};
