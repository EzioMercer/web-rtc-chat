import { chatOf } from '../../../core/chat/chatOf.ts';
import type { Shelf } from '../../../core/chat/Shelf.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { savedPeriods } from '../../../core/history/savedPeriods.ts';
import type { Period } from '../../../utils/Period.ts';
import { periodStart } from '../../../utils/periodStart.ts';
import { shelfMessages } from '../../chat/shelfMessages.ts';
import type { AppThunk } from '../../store.ts';
import { partlyLoaded } from './partlyLoaded.ts';

// The days, months or years (their starts, see periodStart) from `from` up to `to` in which chat `key`, or only its
// list `shelf`, has a message shown, for a calendar: the loaded ones', and the saved ones' when not all of them are
// loaded (what isn't saved yet is loaded).
export const chatPeriods = (
  key: string,
  from: number,
  to: number,
  period: Period,
  shelf?: Shelf,
): AppThunk<Promise<Set<number>>> => async (dispatch, getState) => {
  const { chat } = getState();
  const found = new Set((shelf === undefined ? chatOf(chat, key).messages : shelfMessages(chat, key, shelf))
    .filter(message => message.kind !== MessageKind.Deleted && message.at >= from && message.at < to)
    .map(message => periodStart(message.at, period)));

  if (dispatch(partlyLoaded(key))) {
    (await historySaver.read(() => savedPeriods(key, from, to, period, shelf))).forEach(start => found.add(start));
  }

  return found;
};
