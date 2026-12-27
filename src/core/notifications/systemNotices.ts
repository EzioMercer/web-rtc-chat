import { noticeAccess } from './noticeAccess.ts';
import { type Notice, NoticeAccess, type NoticeTag } from './types.ts';

// One after another, or a close right after a show would find nothing to close yet.
let last: Promise<unknown> = Promise.resolve();

const inTurn = <T>(job: () => Promise<T>): Promise<T> => {
  const next = last.then(job);

  last = next.catch(() => undefined);

  return next;
};

const worker = async () => (
  'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
);

// The system's own notifications, shown through the service worker (public/sw.js, which also hears a tap on one). They
// hold only the words shown: nothing in them says which chat they are about, as the system keeps them outside our
// encryption.
export const systemNotices = {
  // Whether it could be shown.
  show: (tag: NoticeTag, { title, body, silent, again, stays }: Notice): Promise<boolean> => inTurn(async () => {
    if (noticeAccess() !== NoticeAccess.Allowed) {
      return false;
    }

    try {
      const registration = await worker();
      // TypeScript doesn't know `renotify`; browsers without it ignore it.
      const options: NotificationOptions & { renotify: boolean } = {
        tag,
        body,
        silent,
        renotify: again,
        requireInteraction: stays,
        icon: `${import.meta.env.BASE_URL}icon-192.png`,
      };

      await registration?.showNotification(title, options);

      return Boolean(registration);
    } catch (err) {
      console.warn('Notification not shown', err);

      return false;
    }
  }),
  // That one, or all of them.
  close: (tag?: NoticeTag): Promise<void> => inTurn(async () => {
    const shown = await (await worker())?.getNotifications?.(tag ? { tag } : undefined) ?? [];

    shown.forEach(notice => notice.close());
  }),
};
