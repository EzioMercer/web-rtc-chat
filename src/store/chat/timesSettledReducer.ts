import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { type ChatState, MessageKind } from '../../core/chat/types.ts';
import type { Keyed } from './Keyed.ts';
import { track } from './track.ts';

// Moves a time that went with the message's own by `by`.
const shift = (time: number | undefined, by: number) => (time === undefined ? undefined : time + by);

// The world's times of messages stamped while it wasn't known (see settledTimes): each takes its time, and the times
// that were stamped with it (a live location's end, its last move, how long its stop is sent; a marker's end) move
// with it. They need nothing more for it (see needsCare).
export const timesSettledReducer = (
  state: ChatState,
  { payload }: PayloadAction<Keyed<{ times: Record<string, number> }>>,
) => {
  const list = state.conversations[payload.key];

  Object.entries(payload.times).forEach(([id, at]) => {
    const message = messageById(list, id);

    if (!message?.unsure) {
      return;
    }

    const by = at - message.at;

    message.at = at;
    delete message.unsure;

    // The mark of how far they have seen ours keeps the time of the message it names (see SeenPoint).
    const point = state.seen[payload.key]?.theirs;

    if (point?.id === id) {
      point.at = at;
    }

    if (message.kind === MessageKind.Location) {
      Object.assign(message, {
        liveUntil: shift(message.liveUntil, by),
        updatedAt: shift(message.updatedAt, by),
        stopUntil: shift(message.stopUntil, by),
      });
      (['liveUntil', 'updatedAt', 'stopUntil'] as const).forEach((field) => {
        if (message[field] === undefined) {
          delete message[field];
        }
      });
    } else if (message.kind === MessageKind.Deleted && message.until !== undefined) {
      message.until += by;
    }

    track(state, payload.key, message);
  });
};
