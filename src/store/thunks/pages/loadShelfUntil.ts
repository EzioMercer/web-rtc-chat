import type { Shelf } from '../../../core/chat/Shelf.ts';
import { PAGE_MESSAGES } from '../../../core/history/config.ts';
import { data } from '../../../core/storage/data.ts';
import { shelfMessages } from '../../chat/shelfMessages.ts';
import type { AppThunk } from '../../store.ts';
import { partlyLoaded } from './partlyLoaded.ts';
import { readShelf } from './readShelf.ts';
import type { ShelfPart } from './types.ts';

// Loads the page of list `shelf` of chat `key` that ends right before time `until`, the end of a month to go to, not
// what is between it and the page read before. Resolves to the part of the list that is read now, or null when nothing
// on it is that old.
export const loadShelfUntil = (key: string, shelf: Shelf, until: number): AppThunk<Promise<ShelfPart | null>> =>
  async (dispatch, getState) => {
    if (dispatch(partlyLoaded(key))) {
      let newest = false;

      const rows = await dispatch(readShelf(key, async () => {
        const next = await data.messageFrom(key, until);

        newest = next === null;

        return data.shelfBefore(key, shelf, next?.pos ?? null, PAGE_MESSAGES);
      }));

      const last = rows.at(-1);

      return last
        ? {
            older: rows.length < PAGE_MESSAGES ? null : { id: rows[0].id, at: rows[0].at, pos: rows[0].pos },
            newer: newest ? null : { id: last.id, at: last.at, pos: last.pos, skipped: 0 },
          }
        : null;
    }

    const loaded = shelfMessages(getState().chat, key, shelf);
    const older = loaded.filter(({ at }) => at < until);
    const last = older.at(-1);
    const first = older.at(-PAGE_MESSAGES);

    return last
      ? {
          older: first && first !== older[0] ? { id: first.id, at: first.at, pos: null } : null,
          newer: older.length === loaded.length ? null : { id: last.id, at: last.at, pos: null, skipped: 0 },
        }
      : null;
  }
;
