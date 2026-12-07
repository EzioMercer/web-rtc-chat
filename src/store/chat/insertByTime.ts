import type { ChatState, Message } from '../../core/chat/types.ts';
import { linked } from './linked.ts';
import { track } from './track.ts';

// Puts a message where its time belongs. Only messages that waited (written while the connection was down) move
// up, and only past the few newer ones, so a live chat is never re-sorted.
export const insertByTime = (state: ChatState, key: string, message: Message) => {
  const list = (state.conversations[key] ??= []);
  let index = list.length;

  while (index > 0 && list[index - 1].at > message.at) {
    index -= 1;
  }

  const added = linked(list, message);

  list.splice(index, 0, added);
  track(state, key, added);
};
