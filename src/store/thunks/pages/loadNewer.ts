import { PAGE_MESSAGES } from '../../../core/history/config.ts';
import { placedMessages } from '../../../core/history/placedMessages.ts';
import { data } from '../../../core/storage/data.ts';
import type { AppThunk } from '../../store.ts';
import { readSaved } from './readSaved.ts';

// Reads the page of chat `key` saved right after loaded message `last`, the end of a stretch further back than the
// newest one (see ChatState.gaps). A short page is the chat's end.
export const loadNewer = (key: string, last: string): AppThunk<Promise<void>> => dispatch => dispatch(
  readSaved(key, async (places) => {
    const pos = places.get(last);

    if (pos === undefined) {
      return [];
    }

    const rows = await data.messagesAfter(key, pos, PAGE_MESSAGES);

    return [{ rows: placedMessages(rows), after: last, before: rows.length < PAGE_MESSAGES ? null : undefined }];
  }),
);
