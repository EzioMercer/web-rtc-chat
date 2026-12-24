import { chatOf } from '../../../core/chat/chatOf.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { savedFrom } from '../../../core/history/savedFrom.ts';
import type { AppThunk } from '../../store.ts';
import { loadAround } from './loadAround.ts';
import { partlyLoaded } from './partlyLoaded.ts';

// The first message shown of chat `key` on the day from `day` up to `end`, loaded with the ones around it; null when
// the day has none.
export const findDay = (key: string, day: number, end: number): AppThunk<Promise<string | null>> => async (
  dispatch,
  getState,
) => {
  if (dispatch(partlyLoaded(key))) {
    const found = await historySaver.read(() => savedFrom(key, day));

    if (found && found.message.at < end && await dispatch(loadAround(key, found.message.id))) {
      return found.message.id;
    }
  }

  return chatOf(getState().chat, key).messages
    .find(message => message.kind !== MessageKind.Deleted && message.at >= day && message.at < end)?.id ?? null;
};
