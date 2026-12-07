import { PAGE_MESSAGES } from '../../../core/history/config.ts';
import { placedMessages } from '../../../core/history/placedMessages.ts';
import { data } from '../../../core/storage/data.ts';
import type { AppThunk } from '../../store.ts';
import { readSaved } from './readSaved.ts';

// Reads the page of chat `key` saved right before loaded message `first` (one with unloaded messages before it: see
// ChatState.gaps). A short page is the chat's start.
export const loadOlder = (key: string, first: string): AppThunk<Promise<void>> => dispatch => dispatch(
  readSaved(key, async (places) => {
    const pos = places.get(first);

    if (pos === undefined) {
      return [];
    }

    const rows = await data.messagesBefore(key, pos, PAGE_MESSAGES);

    return [{ rows: placedMessages(rows), before: first, after: rows.length < PAGE_MESSAGES ? null : undefined }];
  }),
);
