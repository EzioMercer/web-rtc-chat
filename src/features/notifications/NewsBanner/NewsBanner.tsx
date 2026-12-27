import { useEffect, useEffectEvent, useState } from 'react';
import { Motion } from '../../../core/theme/types.ts';
import { useInFront } from '../../../hooks/useInFront.ts';
import { useT } from '../../../hooks/useT.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { cx } from '../../../utils/cx.ts';
import { BANNER_LEAVE_MS, BANNER_MS } from '../config.ts';
import type { NewsWords } from '../types.ts';
import styles from './NewsBanner.module.css';
import { useSwipeAway } from './useSwipeAway.ts';

type Props = {
  words: NewsWords;
  // A tap on it: to what it tells about.
  onOpen: () => void;
  // It has slid away.
  onGone: () => void;
};

// New messages, at the top of the screen for a few seconds (see useNotifications): one banner, however many come. A
// swipe up or sideways, its X or Escape in it sends it away earlier. It never takes the focus, and screen readers hear
// about the messages anyway (useAnnouncements).
export const NewsBanner = ({ words, onOpen, onGone }: Props) => {
  const t = useT();
  const still = useAppSelector(state => state.theme.motion === Motion.Off);
  const names = useAppSelector(state => state.settings.notifications.names);
  const contact = useAppSelector(state => state.contacts.list.find(({ id }) => names && id === words.chat));
  const front = useInFront();
  const [pointed, setPointed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { ref, swiping, handlers, justSwiped } = useSwipeAway(() => setLeaving(true));
  const waits = pointed || focused || swiping || !front;
  const { count } = words;

  useEffect(() => {
    if (waits || leaving) {
      return undefined;
    }

    const timer = window.setTimeout(() => setLeaving(true), BANNER_MS);

    return () => window.clearTimeout(timer);
  }, [waits, leaving, count]);

  const gone = useEffectEvent(onGone);

  useEffect(() => {
    if (!leaving) {
      return undefined;
    }

    const timer = window.setTimeout(() => gone(), still ? 0 : BANNER_LEAVE_MS);

    return () => window.clearTimeout(timer);
  }, [leaving, still]);

  return (
    <section
      ref={ref}
      className={cx(styles.banner, swiping && styles.swiping, leaving && styles.leaving)}
      aria-label={t('notifications.title')}
      {...handlers}
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          // Only the banner, not the window it is drawn in.
          e.preventDefault();
          e.stopPropagation();
          setLeaving(true);
        }
      }}
    >
      <button className={styles.open} type="button" onClick={() => justSwiped() || onOpen()}>
        <Avatar picture={contact?.picture} name={contact && words.title} icon="chat" size={40} />
        <span className={styles.words}>
          <b className={styles.title} dir="auto">{words.title}</b>
          {words.body && <span className={styles.body} dir="auto">{words.body}</span>}
        </span>
      </button>
      <IconButton icon="close" label={t('common.close')} onClick={() => setLeaving(true)} />
    </section>
  );
};
