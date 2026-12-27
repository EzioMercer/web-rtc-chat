import { useRef, useState } from 'react';
import { noticeAccess } from '../../core/notifications/noticeAccess.ts';
import { NoticeAccess } from '../../core/notifications/types.ts';
import { playChime } from '../../core/sound/playChime.ts';
import { now } from '../../core/time/now.ts';
import { useNarrow } from '../../hooks/useNarrow.ts';
import { CallStatus } from '../../store/call/types.ts';
import { store } from '../../store/store.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { useTopWindow } from '../../ui/Dialog/useTopWindow.ts';
import { isInFront } from '../../utils/isInFront.ts';
import type { Arrived } from './arrivedSince.ts';
import { CHIME_EVERY_MS } from './config.ts';
import { newsIn } from './newsIn.ts';
import type { NewsItem } from './types.ts';
import { useArrivals } from './useArrivals.ts';
import { useNewsWords } from './useNewsWords.ts';
import { useSystemNews } from './useSystemNews.ts';

// Tells about new messages, never in two ways at once. Someone in the app gets a sound and our banner, only while the
// chat list, which shows them too, isn't on screen (on a phone, a chat or a window fills it), and nothing about the
// chat they are looking at. Someone in another tab or program gets the system's notification, or only the sound when
// it can't be shown: nobody would see the banner.
export const useNotifications = () => {
  const narrow = useNarrow();
  const selected = useAppSelector(state => state.ui.selected);
  const covered = useTopWindow() !== null;
  const listShown = !narrow || (selected === null && !covered);
  const [items, setItems] = useState<NewsItem[]>([]);
  const words = useNewsWords(items, true);
  const chimedAt = useRef(-CHIME_EVERY_MS);

  // The list is on screen, or everything told was read or deleted: over.
  if (items.length && (listShown || !words.count)) {
    setItems([]);
  }

  // In a call nothing but the call sounds (see soundEngine).
  const chime = () => {
    const { call, settings: { notifications } } = store.getState();

    if (!notifications.sound || call.status !== CallStatus.Idle) {
      return;
    }

    if (performance.now() - chimedAt.current >= CHIME_EVERY_MS) {
      chimedAt.current = performance.now();
      void playChime();
    }
  };

  const system = useSystemNews(chime);

  useArrivals((arrived: Arrived) => {
    const { contacts, settings: { notifications }, ui } = store.getState();
    const front = isInFront();
    const news = newsIn(arrived, contacts.list, now()).filter(({ chat }) => !front || chat !== ui.selected);

    if (!news.length) {
      return;
    }

    if (front && notifications.banner && !listShown) {
      setItems(shown => [...shown, ...news]);
    }

    if (!front && notifications.system && noticeAccess() === NoticeAccess.Allowed) {
      system.tell(news);
    } else {
      chime();
    }
  });

  return { banner: { words, clear: () => setItems([]) }, system };
};
