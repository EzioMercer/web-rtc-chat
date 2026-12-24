import { settledTimes } from '../../../core/chat/settledTimes.ts';
import { clockState } from '../../../core/time/clockState.ts';
import { now } from '../../../core/time/now.ts';
import { timeKnown } from '../../../core/time/timeKnown.ts';
import { timesSettled } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { waitingMessages } from '../../chat/waitingMessages.ts';

// Once the world's time is known: every message stamped while it wasn't takes its world's time (see settledTimes),
// before anything new joins a chat. They are all on their chats' waiting lists, so loaded (see Chat.waiting).
export const settleTimes = (): AppThunk => (dispatch, getState) => {
  if (!timeKnown()) {
    return;
  }

  const clock = { world: now(), tick: performance.now(), page: clockState.page, jumpTick: clockState.jumpTick };

  Object.entries(getState().chat).forEach(([key, chat]) => {
    if (!waitingMessages(chat).some(message => message.unsure)) {
      return;
    }

    const times = settledTimes(chat.messages, chat.gaps, clock);

    if (times.size) {
      dispatch(timesSettled({ key, times: Object.fromEntries(times) }));
    }
  });
};
