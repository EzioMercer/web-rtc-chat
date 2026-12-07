import type { ChatState, Message } from '../../core/chat/types.ts';
import { linked } from './linked.ts';
import { track } from './track.ts';

// Puts a message where its time belongs. Only messages that waited (written while the connection was down) move
// up, and only past the few newer ones, so a live chat is never re-sorted. It never goes before a message that has
// unloaded ones right before it (see ChatState.gaps): its place there isn't known, so it stays just after.
export const insertByTime = (state: ChatState, key: string, message: Message) => {
  const list = (state.conversations[key] ??= []);
  const gaps = state.gaps[key] ?? [];
  let index = list.length;

  while (index > 0 && list[index - 1].at > message.at && !gaps.includes(list[index - 1].id)) {
    index -= 1;
  }

  const added = linked(list, message);

  list.splice(index, 0, added);
  track(state, key, added);
};
