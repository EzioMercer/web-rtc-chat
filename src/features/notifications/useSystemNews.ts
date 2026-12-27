import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { systemNotices } from '../../core/notifications/systemNotices.ts';
import { NoticeTag } from '../../core/notifications/types.ts';
import { useInFront } from '../../hooks/useInFront.ts';
import { CallStatus } from '../../store/call/types.ts';
import { store } from '../../store/store.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import type { NewsItem } from './types.ts';
import { useNewsWords } from './useNewsWords.ts';

const NONE: NewsItem[] = [];

// New messages in one notification of the system's, for whoever is in another tab or program. It follows what is left
// to tell: fewer once some are deleted, gone once all are, or once they are read in the app. `onFailed`: the system
// couldn't show it after all.
export const useSystemNews = (onFailed: () => void) => {
  const on = useAppSelector(state => state.settings.notifications.system);
  const front = useInFront();
  // `round`: how often something came. The words may be the same as before (one deleted, another came).
  const [{ items, round }, setNews] = useState({ items: NONE, round: 0 });
  const words = useNewsWords(on ? items : NONE, front);
  // What the system shows now, and since which round.
  const shown = useRef<{ words: string; round: number } | null>(null);

  const clear = () => setNews(news => ({ ...news, items: NONE }));

  // Everything told was read or deleted: over.
  if (items.length && !words.count) {
    clear();
  }

  const update = useEffectEvent(() => {
    const { title, body, count } = words;
    const all = JSON.stringify([title, body]);

    if (shown.current?.words === all && shown.current.round === round) {
      return;
    }

    // In the app nothing pops up: what isn't true any more just goes.
    if (!count || front) {
      if (shown.current) {
        shown.current = null;
        void systemNotices.close(NoticeTag.News);
        clear();
      }

      return;
    }

    const { call, settings: { notifications } } = store.getState();
    const again = shown.current?.round !== round;

    shown.current = { words: all, round };
    // In a call nothing but the call sounds (see soundEngine).
    void systemNotices.show(NoticeTag.News, {
      title,
      body,
      silent: !again || !notifications.sound || call.status !== CallStatus.Idle,
      again,
      stays: false,
    }).then(done => done || onFailed());
  });

  useEffect(() => update(), [words.title, words.body, words.count, round, front]);

  return {
    words,
    tell: (news: NewsItem[]) => setNews(before => ({ items: [...before.items, ...news], round: before.round + 1 })),
    clear,
  };
};
