import type { Reactions } from '../../core/chat/types.ts';
import type { Linked } from './linkable.ts';

// Changes a message's reactions through `change`, then leaves out what is empty, so one without reactions has none.
export const changeReactions = (message: Linked, change: (reactions: Reactions) => void) => {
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
