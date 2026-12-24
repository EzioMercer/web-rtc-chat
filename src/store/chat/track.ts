import { needsCare } from '../../core/chat/needsCare.ts';
import type { Chat, Message } from '../../core/chat/types.ts';
import { now } from '../../core/time/now.ts';
import { untrack } from './untrack.ts';

// Puts a message on its chat's waiting list, or takes it off, by whether it still needs something done (see
// needsCare). Every change to a message goes through here, so the list never misses one.
export const track = (chat: Chat, message: Message, time = now()) => {
  if (!needsCare(message, time)) {
    untrack(chat, message.id);
  } else if (!chat.waiting.includes(message.id)) {
    chat.waiting.push(message.id);
  }
};
