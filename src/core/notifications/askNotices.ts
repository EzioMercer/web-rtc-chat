import { noticeAccess } from './noticeAccess.ts';
import { NoticeAccess } from './types.ts';

// Has the browser ask the user whether the app may show notifications, if it hasn't yet. Only from a tap or a key
// press: browsers don't ask otherwise.
export const askNotices = async (): Promise<NoticeAccess> => {
  if (noticeAccess() === NoticeAccess.Ask) {
    await Notification.requestPermission();
  }

  return noticeAccess();
};
