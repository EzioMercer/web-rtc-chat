import { chatOf } from '../../core/chat/chatOf.ts';
import { unreadCount } from '../../store/chat/unreadCount.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

// What is unread in a chat: how many of their messages, and whether it was marked as unread by hand.
export const useUnread = (key: string) => {
  const count = useAppSelector(state => unreadCount(chatOf(state.chat, key)));
  const dot = useAppSelector(state => chatOf(state.chat, key).unread.dot === true);

  return { count, dot };
};
