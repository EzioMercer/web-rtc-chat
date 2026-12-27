import { useEffect } from 'react';
import { chatOf } from '../../core/chat/chatOf.ts';
import { isSnoozed } from '../../core/contacts/isSnoozed.ts';
import { MANUAL_KEY } from '../../core/webrtc/config.ts';
import { useFormat } from '../../hooks/useFormat.ts';
import { useSnoozeTime } from '../../hooks/useSnoozeTime.ts';
import { unreadCount } from '../../store/chat/unreadCount.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { APP_TITLE } from '../../utils/APP_TITLE.ts';

// How many messages are unread, in the browser's tab: "(3) P2P WebRTC Chat". Those of snoozed chats don't count.
export const useTitleCount = () => {
  const format = useFormat();
  const contacts = useAppSelector(state => state.contacts.list);
  const time = useSnoozeTime(contacts);
  const count = useAppSelector(({ chat }) => contacts.reduce(
    (sum, contact) => (isSnoozed(contact, time) ? sum : sum + unreadCount(chatOf(chat, contact.id))),
    unreadCount(chatOf(chat, MANUAL_KEY)),
  ));

  useEffect(() => {
    document.title = count ? `(${format.number(count)}) ${APP_TITLE}` : APP_TITLE;

    return () => {
      document.title = APP_TITLE;
    };
  }, [count, format]);
};
