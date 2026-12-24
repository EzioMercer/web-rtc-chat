import type { Chat } from '../../core/chat/types.ts';
import { unreadCount } from './unreadCount.ts';

// Whether a chat shows a count or a dot.
export const isUnread = (chat: Chat) => chat.unread.dot === true || unreadCount(chat) > 0;
