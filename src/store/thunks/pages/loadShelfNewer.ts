import type { Shelf } from '../../../core/chat/Shelf.ts';
import { PAGE_MESSAGES } from '../../../core/history/config.ts';
import { data } from '../../../core/storage/data.ts';
import { Period } from '../../../utils/Period.ts';
import { periodAfter } from '../../../utils/periodAfter.ts';
import { shelfMessages } from '../../chat/shelfMessages.ts';
import { shelfUpTo } from '../../chat/shelfUpTo.ts';
import type { AppThunk } from '../../store.ts';
import { partlyLoaded } from './partlyLoaded.ts';
import { readShelf } from './readShelf.ts';
import type { ShelfEdge, ShelfNewerEdge } from './types.ts';

// Loads the page of list `shelf` of chat `key` after `edge`. Resolves to the newer end of what is read now, or null
// once nothing on the list is newer.
export const loadShelfNewer = (
  key: string,
  shelf: Shelf,
  edge: ShelfEdge,
): AppThunk<Promise<ShelfNewerEdge | null>> => async (dispatch, getState) => {
  if (dispatch(partlyLoaded(key))) {
    let skipped = 0;

    const rows = await dispatch(readShelf(key, async () => {
      const page = await data.shelfAfter(key, shelf, edge.pos, PAGE_MESSAGES);
      const last = page.at(-1);

      if (last && page.length === PAGE_MESSAGES) {
        const next = await data.messageFrom(key, periodAfter(last.at, Period.Month));

        skipped = await data.shelfCount(key, shelf, last.pos, next?.pos ?? null);
      }

      return page;
    }));

    const last = rows.at(-1);

    return last && rows.length === PAGE_MESSAGES ? { id: last.id, at: last.at, pos: last.pos, skipped } : null;
  }

  const loaded = shelfMessages(getState().chat, key, shelf);
  const end = shelfUpTo(loaded, edge) + PAGE_MESSAGES;

  if (end >= loaded.length) {
    return null;
  }

  const { id, at } = loaded[end - 1];
  const nextMonth = periodAfter(at, Period.Month);

  return { id, at, pos: null, skipped: loaded.slice(end).filter(message => message.at < nextMonth).length };
};
