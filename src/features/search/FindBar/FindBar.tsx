import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { wordsOf } from '../../../core/chat/wordsOf.ts';
import { MAX_FOUND } from '../../../core/search/config.ts';
import { SearchScope } from '../../../core/search/SearchScope.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { searchChat } from '../../../store/thunks/search/searchChat.ts';
import { showFound } from '../../../store/thunks/search/showFound.ts';
import { findEnded } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import { announce } from '../../../ui/Hidden/announce.ts';
import { Status } from '../../../ui/Status/Status.tsx';
import { quotePreview } from '../../chat/ReplyQuote/quotePreview.ts';
import { SearchInput } from '../SearchInput.tsx';
import { useAnswer } from '../useAnswer.ts';
import { cx } from '../../../utils/cx.ts';
import styles from './FindBar.module.css';

type Props = {
  convKey: string;
  // Messages are being selected: their bar is in its place, and the search goes on after it.
  hidden: boolean;
  // Under the messages, where its arrows go.
  arrowSlot: HTMLElement | null;
};

// Searching the open chat, in its header's place: the newest message found shows at once, the arrows and Enter go to
// the ones before it and after it. The arrows are over the end of the messages, where a thumb reaches them. X, Escape
// or going back ends it, and the chat stays where it is.
export const FindBar = ({ convKey, hidden, arrowSlot }: Props) => {
  const t = useT();
  const format = useFormat();
  const dispatch = useAppDispatch();
  const [typed, setTyped] = useState('');
  const answer = useAnswer(typed, SearchScope.All, MAX_FOUND, (words, scope, limit) => (
    searchChat(convKey, words, scope, limit)
  ));
  // What was searched for, and the message shown of it (null: it found nothing).
  const [shown, setShown] = useState<{ typed: string; id: string | null }>({ typed: '', id: null });

  const ids = answer?.found ?? [];
  const at = shown.id === null ? -1 : ids.indexOf(shown.id);

  // Another search shows its newest. The same one asked again (something changed in the chat) moves nothing.
  if (answer && answer.typed !== shown.typed) {
    setShown({ typed: answer.typed, id: ids[0] ?? null });
  }

  useEffect(() => {
    dispatch(showFound(convKey, shown.id, shown.typed))
      .then((message) => {
        if (message) {
          announce(wordsOf(message) ?? quotePreview(t, message));
        }
      })
      .catch((err: unknown) => console.warn('The chat could not be read', err));
  }, [dispatch, convKey, shown, t]);

  const go = (to: number) => {
    if (ids[to] !== undefined) {
      setShown({ typed: shown.typed, id: ids[to] });
    }
  };

  const asked = typed.trim() !== '' && answer?.typed === typed;
  const total = `${format.number(ids.length)}${ids.length === MAX_FOUND ? '+' : ''}`;

  const place = () => {
    if (!asked) {
      return null;
    }

    if (answer.found === null) {
      return t('search.failed');
    }

    return ids.length ? t('search.place', { index: Math.max(at, 0) + 1, total }) : t('search.none');
  };

  return (
    <search className={cx(styles.bar, hidden && styles.hidden)}>
      <IconButton icon="close" label={t('search.close')} onClick={() => dispatch(findEnded())} />
      <SearchInput
        className={styles.input}
        label={t('search.inChat')}
        placeholder={t('search.inChat')}
        value={typed}
        onChange={setTyped}
        autoFocus
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            dispatch(findEnded());
          } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            go(at + (e.shiftKey ? -1 : 1));
          }
        }}
      />
      <Status className={styles.place}>{place()}</Status>
      {arrowSlot && !hidden && ids.length > 1 && createPortal(
        <div className={styles.arrows} role="group" aria-label={t('search.inChat')}>
          <IconButton
            icon="chevronUp"
            label={t('search.older')}
            variant={IconButtonVariant.Floating}
            disabled={at + 1 >= ids.length}
            onClick={() => go(at + 1)}
          />
          <IconButton
            icon="chevronDown"
            label={t('search.newer')}
            variant={IconButtonVariant.Floating}
            disabled={at <= 0}
            onClick={() => go(at - 1)}
          />
        </div>,
        arrowSlot,
      )}
    </search>
  );
};
