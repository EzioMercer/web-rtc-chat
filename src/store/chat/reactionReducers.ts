import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { type ChatState, MessageAuthor, type Reactions } from '../../core/chat/types.ts';
import type { Keyed } from './Keyed.ts';
import { type Linked, linkable } from './linkable.ts';
import { track } from './track.ts';

// A message there to react to: one in the chat, not a marker or the app's own note.
const reactable = (state: ChatState, key: string, id: string): Linked | null => {
  const message = messageById(state.conversations[key], id);

  return linkable(message) && message.from !== MessageAuthor.System ? message : null;
};

// Changes a message's reactions through `change`, then leaves out what is empty, so one without reactions has none.
const changeReactions = (message: Linked, change: (reactions: Reactions) => void) => {
  const reactions: Reactions = { ...message.reactions };

  change(reactions);

  const kept: Reactions = {
    ...(reactions.mine ? { mine: reactions.mine } : {}),
    ...(reactions.theirs ? { theirs: reactions.theirs } : {}),
    ...(reactions.telling ? { telling: true } : {}),
  };

  if (Object.keys(kept).length) {
    message.reactions = kept;
  } else {
    delete message.reactions;
  }
};

// Reactions (see Reactions): ours as we choose it, theirs as it comes, and theirs confirming ours. `emoji` is one
// emoji, or '' for none. Which messages may get ours is checked where it is offered (see canReact).
export const reactionReducers = {
  // Ours set, replaced or taken away: it waits to be sent (see needsCare). Choosing what is already there changes
  // nothing.
  messageReacted: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; emoji: string }>>) => {
    const { key, id, emoji } = payload;
    const message = reactable(state, key, id);

    if (!message || (message.reactions?.mine ?? '') === emoji) {
      return;
    }

    changeReactions(message, (reactions) => {
      reactions.mine = emoji;
      reactions.telling = true;
    });
    track(state, key, message);
  },
  // Theirs: only `theirs` changes. One we don't have, a marker or the app's own note gets none.
  peerReacted: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; emoji: string }>>) => {
    const { key, id, emoji } = payload;
    const message = reactable(state, key, id);

    if (!message || (message.reactions?.theirs ?? '') === emoji) {
      return;
    }

    changeReactions(message, (reactions) => {
      reactions.theirs = emoji;
    });
  },
  // They confirmed ours (see AckOf.React): it stops going, unless we changed it again meanwhile.
  reactionDelivered: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; emoji: string }>>) => {
    const { key, id, emoji } = payload;
    const message = reactable(state, key, id);

    if (!message?.reactions?.telling || (message.reactions.mine ?? '') !== emoji) {
      return;
    }

    changeReactions(message, (reactions) => {
      delete reactions.telling;
    });
    track(state, key, message);
  },
};
