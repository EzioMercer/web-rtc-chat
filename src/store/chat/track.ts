import { needsCare } from '../../core/chat/needsCare.ts';
import type { ChatState, Message } from '../../core/chat/types.ts';
import { untrack } from './untrack.ts';

// Puts a message on its chat's waiting list, or takes it off, by whether it still needs something done (see
// needsCare). Every change to a message goes through here, so the list never misses one.
export const track = (state: ChatState, key: string, message: Message, now = Date.now()) => {
  const listed = state.waiting[key]?.includes(message.id) ?? false;

  if (!needsCare(message, now)) {
    untrack(state, key, message.id);
  } else if (!listed) {
    (state.waiting[key] ??= []).push(message.id);
  }
};
