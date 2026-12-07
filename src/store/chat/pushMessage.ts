import type { ChatState, Message } from '../../core/chat/types.ts';
import { linked } from './linked.ts';
import { track } from './track.ts';

// Adds a message at the end of its chat.
export const pushMessage = (state: ChatState, key: string, message: Message) => {
  const list = (state.conversations[key] ??= []);
  const added = linked(list, message);

  list.push(added);
  track(state, key, added);
};
