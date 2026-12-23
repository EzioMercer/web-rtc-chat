import type { ReactNode } from 'react';
import { startCall } from '../../../store/thunks/call/startCall.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import styles from './ChatHeader.module.css';
import { CallStatus } from '../../../store/call/types.ts';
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
  // Extra buttons, e.g. the safety code.
  actions?: ReactNode;
  // Without the call buttons (Notes).
  noCalls?: boolean;
};

export const ChatHeader = ({ convKey, title, mood, subtitle, connected, avatar, actions, noCalls }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const idle = useAppSelector(state => state.call.status === CallStatus.Idle);
  const disabled = !connected || !idle;

  return (
    <div className={styles.header}>
      <span className={styles.back}>
        <IconButton icon="back" label={t('chat.back')} onClick={() => dispatch(selectConversation(null))} />
      </span>
      {avatar && <span className={styles.avatar}>{avatar}</span>}
      <div className={styles.titles}>
        <span className={styles.titleRow}>
          <h2 className={styles.title}>{title}</h2>
          {mood && <span className={styles.mood}>{mood}</span>}
        </span>
        <span className={styles.subtitle} role="status">{subtitle}</span>
      </div>
      <div className={styles.actions}>
        {actions}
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
      </div>
    </div>
  );
};
