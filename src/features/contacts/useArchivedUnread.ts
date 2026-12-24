import { chatOf } from '../../core/chat/chatOf.ts';
import { unreadCount } from '../../store/chat/unreadCount.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

// What is unread in the archived chats together: how many of their messages, and whether one was marked as unread by
// hand.
export const useArchivedUnread = () => {
  const count = useAppSelector(({ contacts, chat }) => contacts.list.reduce(
    (sum, contact) => (contact.archived ? sum + unreadCount(chatOf(chat, contact.id)) : sum),
    0,
  ));
  const dot = useAppSelector(({ contacts, chat }) => contacts.list.some(
    contact => contact.archived && chatOf(chat, contact.id).unread.dot === true,
  ));

  return { count, dot };
};
