import { chatOf } from '../../core/chat/chatOf.ts';
import { isSnoozed } from '../../core/contacts/isSnoozed.ts';
import { isUnread } from '../../store/chat/isUnread.ts';
import { unreadCount } from '../../store/chat/unreadCount.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { useSnoozeTime } from '../../hooks/useSnoozeTime.ts';

// What is unread in the archived chats together: how many of their messages, whether one was marked as unread by hand,
// and whether every one of the unread chats is snoozed (`quiet`).
export const useArchivedUnread = () => {
  const archived = useAppSelector(({ contacts }) => contacts.list).filter(contact => contact.archived);
  const time = useSnoozeTime(archived);
  const count = useAppSelector(({ chat }) => archived.reduce(
    (sum, contact) => sum + unreadCount(chatOf(chat, contact.id)),
    0,
  ));
  const dot = useAppSelector(({ chat }) => archived.some(contact => chatOf(chat, contact.id).unread.dot === true));
  const quiet = useAppSelector(({ chat }) => archived.every(
    contact => isSnoozed(contact, time) || !isUnread(chatOf(chat, contact.id)),
  ));

  return { count, dot, quiet };
};
