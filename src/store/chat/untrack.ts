import type { Chat } from '../../core/chat/types.ts';

// Takes message `id` off its chat's waiting list.
export const untrack = (chat: Chat, id: string) => {
  const index = chat.waiting.indexOf(id);

  if (index >= 0) {
    chat.waiting.splice(index, 1);
  }
};
