import { useEffect, useEffectEvent } from 'react';
import { createPortal } from 'react-dom';
import { NoticeTag } from '../../../core/notifications/types.ts';
import { watchOpenedNotices } from '../../../core/notifications/watchOpenedNotices.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { openWindows } from '../../../ui/Dialog/openWindows.ts';
import { useTopWindow } from '../../../ui/Dialog/useTopWindow.ts';
import { NewsBanner } from '../NewsBanner/NewsBanner.tsx';
import { useAnnouncements } from '../useAnnouncements.ts';
import { useCallNotice } from '../useCallNotice.ts';
import { useNotifications } from '../useNotifications.ts';
import { useTitleCount } from '../useTitleCount.ts';

// What is new, told while the app is open. A part of its own, so nothing else is drawn again for it.
export const News = () => {
  const dispatch = useAppDispatch();
  const { banner, system } = useNotifications();
  const caller = useCallNotice();
  const top = useTopWindow();

  useAnnouncements();
  useTitleCount();

  // The chat it was about, or the list when there were several, instead of whatever is open.
  const open = (chat: string | null) => {
    openWindows.closeAll();
    dispatch(selectConversation(chat));
  };

  const opened = useEffectEvent((tag: NoticeTag) => {
    if (tag === NoticeTag.Call) {
      open(caller());
    } else if (system.words.count) {
      open(system.words.chat || null);
      system.clear();
    }
  });

  useEffect(() => watchOpenedNotices(tag => opened(tag)), []);

  // Inside the window that is open, if any: the rest of the page is out of reach then.
  return banner.words.count > 0
    ? createPortal(
        <NewsBanner
          words={banner.words}
          onOpen={() => {
            open(banner.words.chat || null);
            banner.clear();
          }}
          onGone={banner.clear}
        />,
        top ?? document.body,
      )
    : null;
};
