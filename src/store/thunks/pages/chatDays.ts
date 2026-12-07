import { MessageKind } from '../../../core/chat/types.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { savedDays } from '../../../core/history/savedDays.ts';
import { startOfDay } from '../../../utils/startOfDay.ts';
import type { AppThunk } from '../../store.ts';
import { partlyLoaded } from './partlyLoaded.ts';

// The days (their starts, see startOfDay) from `from` up to `to` on which chat `key` has a message shown, for a
// calendar: the loaded ones' days, and the saved ones' when not all of them are loaded (what isn't saved yet is
// loaded).
export const chatDays = (key: string, from: number, to: number): AppThunk<Promise<Set<number>>> => async (
  dispatch,
  getState,
) => {
  const days = new Set((getState().chat.conversations[key] ?? [])
    .filter(message => message.kind !== MessageKind.Deleted && message.at >= from && message.at < to)
    .map(message => startOfDay(message.at)));

  if (dispatch(partlyLoaded(key))) {
    (await historySaver.read(() => savedDays(key, from, to))).forEach(day => days.add(day));
  }

  return days;
};
