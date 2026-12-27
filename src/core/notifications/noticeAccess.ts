import { NoticeAccess } from './types.ts';

const ACCESS: Record<NotificationPermission, NoticeAccess> = {
  default: NoticeAccess.Ask,
  granted: NoticeAccess.Allowed,
  denied: NoticeAccess.Blocked,
};

// Whether the system's notifications can be shown now: the user can change it in the browser at any time. They need the
// service worker too (phones show none without it).
export const noticeAccess = (): NoticeAccess => (
  'Notification' in window && 'serviceWorker' in navigator
    ? ACCESS[Notification.permission]
    : NoticeAccess.Unsupported
);
