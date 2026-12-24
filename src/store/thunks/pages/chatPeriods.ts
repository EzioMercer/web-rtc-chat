import { chatOf } from '../../../core/chat/chatOf.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { savedPeriods } from '../../../core/history/savedPeriods.ts';
import type { Period } from '../../../utils/Period.ts';
import { periodStart } from '../../../utils/periodStart.ts';
import type { AppThunk } from '../../store.ts';
import { partlyLoaded } from './partlyLoaded.ts';

// The days, months or years (their starts, see periodStart) from `from` up to `to` in which chat `key` has a message
// shown, for a calendar: the loaded ones', and the saved ones' when not all of them are loaded (what isn't saved yet
// is loaded).
export const chatPeriods = (
  key: string,
  from: number,
  to: number,
  period: Period,
): AppThunk<Promise<Set<number>>> => async (dispatch, getState) => {
  const found = new Set(chatOf(getState().chat, key).messages
    .filter(message => message.kind !== MessageKind.Deleted && message.at >= from && message.at < to)
    .map(message => periodStart(message.at, period)));

  if (dispatch(partlyLoaded(key))) {
    (await historySaver.read(() => savedPeriods(key, from, to, period))).forEach(start => found.add(start));
  }

  return found;
};
