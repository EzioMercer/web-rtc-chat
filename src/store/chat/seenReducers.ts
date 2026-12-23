import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { seenUpTo } from '../../core/chat/seenUpTo.ts';
import { type ChatState, MessageAuthor, MessageKind } from '../../core/chat/types.ts';
import type { Keyed } from './Keyed.ts';

// How far they have seen our messages (see Seen.theirs).
export const seenReducers = {
  // They have seen our message `id`, and so every one before it: the mark moves there, never back. One we don't have
  // (deleted, or a name that isn't one of ours) changes nothing.
  peerSaw: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
    const { key, id } = payload;
    const list = state.conversations[key];
    const message = messageById(list, id);
    const point = state.seen[key]?.theirs;

    if (!message || message.from !== MessageAuthor.Me || message.kind === MessageKind.Deleted
      || (point && seenUpTo(list, message, point))) {
      return;
    }

    (state.seen[key] ??= {}).theirs = { id, at: message.at };
  },
};
