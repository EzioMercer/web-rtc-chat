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
  subtitle: string;
  connected: boolean;
  // The contact's picture, before the title.
  avatar?: ReactNode;
  // Extra buttons, e.g. the safety code.
  actions?: ReactNode;
};

export const ChatHeader = ({ convKey, title, subtitle, connected, avatar, actions }: Props) => {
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
        <span className={styles.title}>{title}</span>
        <span className={styles.subtitle}>{subtitle}</span>
      </div>
      <div className={styles.actions}>
        {actions}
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
      </div>
    </div>
  );
};
