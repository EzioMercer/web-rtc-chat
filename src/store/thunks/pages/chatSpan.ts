import { chatOf } from '../../../core/chat/chatOf.ts';
import type { Shelf } from '../../../core/chat/Shelf.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { savedSpan } from '../../../core/history/savedSpan.ts';
import { shelfMessages } from '../../chat/shelfMessages.ts';
import type { AppThunk } from '../../store.ts';
import { partlyLoaded } from './partlyLoaded.ts';

// The times of the first and last messages of chat `key`, or of its list `shelf`, the months a calendar can go between;
// null when it has none.
export const chatSpan = (
  key: string,
  shelf?: Shelf,
): AppThunk<Promise<{ first: number; last: number } | null>> => async (dispatch, getState) => {
  const { chat } = getState();
  const times = (shelf === undefined ? chatOf(chat, key).messages : shelfMessages(chat, key, shelf))
    .filter(message => message.kind !== MessageKind.Deleted)
    .map(message => message.at);
  const saved = dispatch(partlyLoaded(key)) ? await historySaver.read(() => savedSpan(key, shelf)) : null;

  if (saved) {
    times.push(saved.first, saved.last);
  }

  return times.length ? { first: Math.min(...times), last: Math.max(...times) } : null;
};
