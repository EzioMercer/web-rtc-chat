import { NoticeTag } from './types.ts';

type Message = { noticeOpened?: NoticeTag };

// Calls back when a notification of the system is tapped (public/sw.js tells every tab of the app, and brings the one
// that answers to the front: one that waits its turn doesn't listen). Returns what stops it.
export const watchOpenedNotices = (onOpened: (tag: NoticeTag) => void) => {
  const hear = ({ data, ports }: MessageEvent<Message | null>) => {
    const tag = data?.noticeOpened;

    if (tag && Object.values(NoticeTag).includes(tag)) {
      ports[0]?.postMessage(true);
      onOpened(tag);
    }
  };

  if (!('serviceWorker' in navigator)) {
    return () => undefined;
  }

  navigator.serviceWorker.addEventListener('message', hear);

  return () => navigator.serviceWorker.removeEventListener('message', hear);
};
