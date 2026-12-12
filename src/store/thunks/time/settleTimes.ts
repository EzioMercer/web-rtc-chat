import { settledTimes } from '../../../core/chat/settledTimes.ts';
import { clockState } from '../../../core/time/clockState.ts';
import { now } from '../../../core/time/now.ts';
import { timeKnown } from '../../../core/time/timeKnown.ts';
import { timesSettled } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';

// Once the world's time is known: every message stamped while it wasn't takes its world's time (see settledTimes),
// before anything new joins a chat. They are all on their chats' waiting lists, so loaded (see ChatState.waiting).
export const settleTimes = (): AppThunk => (dispatch, getState) => {
  if (!timeKnown()) {
    return;
  }

  const clock = { world: now(), tick: performance.now(), page: clockState.page, jumpTick: clockState.jumpTick };

  Object.entries(getState().chat.waiting).forEach(([key, ids]) => {
    const { conversations, gaps } = getState().chat;
    const list = conversations[key] ?? [];

    if (!ids.some(id => list.some(message => message.id === id && message.unsure))) {
      return;
    }

    const times = settledTimes(list, gaps[key] ?? [], clock);

    if (times.size) {
      dispatch(timesSettled({ key, times: Object.fromEntries(times) }));
    }
  });
};
