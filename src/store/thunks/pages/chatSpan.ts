import { chatOf } from '../../../core/chat/chatOf.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { savedSpan } from '../../../core/history/savedSpan.ts';
import type { AppThunk } from '../../store.ts';
import { partlyLoaded } from './partlyLoaded.ts';

// The times of chat `key`'s first and last messages, the months a calendar can go between; null when it has none.
export const chatSpan = (key: string): AppThunk<Promise<{ first: number; last: number } | null>> => async (
  dispatch,
  getState,
) => {
  const times = chatOf(getState().chat, key).messages
    .filter(message => message.kind !== MessageKind.Deleted)
    .map(message => message.at);
  const saved = dispatch(partlyLoaded(key)) ? await historySaver.read(() => savedSpan(key)) : null;

  if (saved) {
    times.push(saved.first, saved.last);
  }

  return times.length ? { first: Math.min(...times), last: Math.max(...times) } : null;
};
