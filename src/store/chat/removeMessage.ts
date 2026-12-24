import type { Chat } from '../../core/chat/types.ts';

// Takes the message at `index` out of a chat's loaded messages. If unloaded messages were right before it (see
// Chat.gaps), they are now right before the next one.
export const removeMessage = (chat: Chat, index: number) => {
  const [removed] = chat.messages.splice(index, 1);

  if (!removed || !chat.gaps.includes(removed.id)) {
    return;
  }

  const next = chat.messages[index];

  chat.gaps = chat.gaps.filter(id => id !== removed.id);

  if (next && !chat.gaps.includes(next.id)) {
    chat.gaps.push(next.id);
  }
};
