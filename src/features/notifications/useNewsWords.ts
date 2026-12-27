import { shallowEqual } from 'react-redux';
import { now } from '../../core/time/now.ts';
import { useT } from '../../hooks/useT.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { chatName } from './chatName.ts';
import { newsWords } from './newsWords.ts';
import { stillNew } from './stillNew.ts';
import type { NewsItem, NewsWords } from './types.ts';

// What to say about `items` as things are now (see stillNew, newsWords): it changes only when the words do.
export const useNewsWords = (items: NewsItem[], looking: boolean): NewsWords => {
  const t = useT();

  return useAppSelector(state => newsWords(
    stillNew(items, state, now(), looking),
    state.settings.notifications,
    chat => chatName(state.contacts.list, chat, t),
    t,
  ), shallowEqual);
};
