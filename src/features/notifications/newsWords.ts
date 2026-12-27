import type { Translate } from '../../core/i18n/types.ts';
import type { NotificationSettings } from '../../core/settings/types.ts';
import { quotePreview } from '../chat/ReplyQuote/quotePreview.ts';
import { MAX_WORDS_CHARS } from './config.ts';
import type { StillNew } from './stillNew.ts';
import type { NewsWords } from './types.ts';

const short = (text: string) => (text.length > MAX_WORDS_CHARS ? `${text.slice(0, MAX_WORDS_CHARS)}…` : text);

// What to say about these messages: how many, and only if chosen whose they are and the newest one's words.
export const newsWords = (
  news: StillNew[],
  { names, text }: Pick<NotificationSettings, 'names' | 'text'>,
  nameOf: (chat: string) => string,
  t: Translate,
): NewsWords => {
  const newest = news.at(-1);

  if (!newest) {
    return { title: '', body: '', chat: '', count: 0 };
  }

  const count = news.length;
  const chats = [...new Set(news.map(({ chat }) => chat))];
  const chat = chats.length === 1 ? chats[0] : '';
  const many = t('news.messages', { count });
  const words = text ? short(quotePreview(t, newest.message)) : '';

  if (!names) {
    return { title: many, body: words, chat, count };
  }

  const name = nameOf(newest.chat);

  if (chat) {
    return words && count === 1
      ? { title: name, body: words, chat, count }
      : { title: words ? `${name} · ${many}` : name, body: words || many, chat, count };
  }

  return {
    title: many,
    body: words ? t('announce.message', { name, text: words }) : chats.map(nameOf).join(', '),
    chat,
    count,
  };
};
