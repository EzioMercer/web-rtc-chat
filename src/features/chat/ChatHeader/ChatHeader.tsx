import type { ReactNode } from 'react';
import { startCall } from '../../../store/thunks/call/startCall.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { cx } from '../../../utils/cx.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import { MenuButton } from '../../../ui/Menu/MenuButton.tsx';
import { findStarted } from '../../../store/ui/uiSlice.ts';
import styles from './ChatHeader.module.css';
import type { HeaderAction } from './types.ts';
import { CallStatus } from '../../../store/call/types.ts';
import { useNarrow } from '../../../hooks/useNarrow.ts';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  convKey: string;
  title: string;
  // The contact's mood (one emoji), after the title.
  mood?: string;
  subtitle: string;
  connected: boolean;
  // The contact's picture, before the title.
  avatar?: ReactNode;
  // Opens the contact's page: a tap on the picture, the title or what is under it. None for what isn't a contact.
  onOpen?: () => void;
  // Its own buttons, e.g. the safety code.
  actions?: HeaderAction[];
  // Has messages to search (not while the manual connection is still being made).
  searchable?: boolean;
  // Without the call buttons (Notes).
  noCalls?: boolean;
};

// Above an open chat: who it is with, how they are reached, the calls and what else it offers. Where the chat has the
// whole narrow screen, what isn't a call is in a menu, so there is room for the name. The title is a button that covers
// the picture and the line under it too (its ::after), so the heading and what the subtitle says stay what they are for
// a screen reader.
export const ChatHeader = ({
  convKey,
  title,
  mood,
  subtitle,
  connected,
  avatar,
  onOpen,
  actions = [],
  searchable = true,
  noCalls,
}: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const idle = useAppSelector(state => state.call.status === CallStatus.Idle);
  const disabled = !connected || !idle;
  // Alone on the screen, without the list and its title, the chat is what the page is about.
  const narrow = useNarrow();
  const Title = narrow ? 'h1' : 'h2';
  const all: HeaderAction[] = [
    ...(searchable
      ? [{ icon: 'search' as const, label: t('search.inChat'), onPick: () => dispatch(findStarted(convKey)) }]
      : []),
    ...actions,
  ];
  const inMenu = narrow && !noCalls && all.length > 1;

  return (
    <div className={styles.header}>
      <span className={styles.back}>
        <IconButton icon="back" label={t('chat.back')} onClick={() => dispatch(selectConversation(null))} />
      </span>
      <div className={styles.who}>
        {avatar && <span className={styles.avatar}>{avatar}</span>}
        <div className={styles.titles}>
          <span className={styles.titleRow}>
            <Title className={cx(styles.title, !onOpen && styles.cut)}>
              {onOpen
                ? (
                    <button
                      className={cx(styles.open, styles.cut)}
                      type="button"
                      title={t('contactPage.title')}
                      aria-haspopup="dialog"
                      onClick={onOpen}
                    >
                      {title}
                    </button>
                  )
                : title}
            </Title>
            {mood && <span className={styles.mood}>{mood}</span>}
          </span>
          <span className={styles.subtitle} role="status">{subtitle}</span>
        </div>
      </div>
      <div className={styles.actions}>
        {!inMenu && all.map(({ icon, label, on, onPick }) => (
          <IconButton
            key={label}
            icon={icon}
            label={label}
            variant={on ? IconButtonVariant.Neutral : IconButtonVariant.Plain}
            onClick={onPick}
          />
        ))}
        {!noCalls && (
          <>
            <IconButton
              icon="phone"
              label={t('chat.audioCall')}
              disabled={disabled}
              onClick={() => dispatch(startCall(convKey, false))}
            />
            <IconButton
              icon="video"
              label={t('chat.videoCall')}
              disabled={disabled}
              onClick={() => dispatch(startCall(convKey, true))}
            />
          </>
        )}
        {inMenu && <MenuButton icon="more" label={t('chat.more')} items={all} end />}
      </div>
    </div>
  );
};
