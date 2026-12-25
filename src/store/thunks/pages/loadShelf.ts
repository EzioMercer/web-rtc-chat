import type { Shelf } from '../../../core/chat/Shelf.ts';
import { PAGE_MESSAGES } from '../../../core/history/config.ts';
import { placedMessages } from '../../../core/history/placedMessages.ts';
import { data } from '../../../core/storage/data.ts';
import type { AppThunk } from '../../store.ts';
import { partlyLoaded } from './partlyLoaded.ts';
import { readSaved } from './readSaved.ts';

// How far back a list was read: the place and the time of the oldest message read of it. Everything on the list from
// that time on is loaded; older ones that are loaded may have others missing between them.
export type ShelfEdge = { pos: number; at: number };

// Reads the page of list `shelf` of chat `key` before `edge` (null: its newest ones) from the saved data, each message
// on its own (see Chat.gaps), however far apart they are in the chat. Resolves to how far back the list is read now,
// or null once all of it is loaded.
export const loadShelf = (key: string, shelf: Shelf, edge: ShelfEdge | null): AppThunk<Promise<ShelfEdge | null>> =>
  async (dispatch) => {
    const read: { edge: ShelfEdge | null } = { edge: null };

    if (dispatch(partlyLoaded(key))) {
      await dispatch(readSaved(key, async () => {
        const rows = await data.shelfBefore(key, shelf, edge?.pos ?? null, PAGE_MESSAGES);

        read.edge = rows.length < PAGE_MESSAGES ? null : { pos: rows[0].pos, at: rows[0].at };

        return placedMessages(rows).map(row => ({ rows: [row] }));
      }));
    }

    return read.edge;
  }
;
