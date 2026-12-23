import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { type ChatState, MessageAuthor, MessageKind } from '../../core/chat/types.ts';
import type { Keyed } from './Keyed.ts';

// What they told us they have seen (see SeenMark).
export const seenReducers = {
  // They have seen these messages of ours. One we don't have (deleted, or a name that isn't one of ours) changes
  // nothing.
  peerSaw: (state: ChatState, { payload }: PayloadAction<Keyed<{ ids: string[] }>>) => {
    payload.ids.forEach((id) => {
      const message = messageById(state.conversations[payload.key], id);

      if (message?.from === MessageAuthor.Me && message.kind !== MessageKind.Deleted) {
        message.seen = true;
      }
    });
  },
};
