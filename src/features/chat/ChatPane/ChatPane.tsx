import { useEffect, useState } from 'react';
import { inviteSafetyCode } from '../../../core/signaling/inviteSafetyCode.ts';
import { verifiedSet } from '../../../store/contacts/contactsSlice.ts';
import { connectContact } from '../../../store/thunks/contact/connectContact.ts';
import { unblockContact } from '../../../store/thunks/contact/unblockContact.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { ChatHeader } from '../ChatHeader/ChatHeader.tsx';
import { Conversation } from '../Conversation/Conversation.tsx';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { SafetyPanel } from '../../contacts/SafetyPanel/SafetyPanel.tsx';
import styles from './ChatPane.module.css';
import { getStatusText } from './getStatusText.ts';
import { SessionRoute } from '../../../core/webrtc/SessionRoute.ts';
import { SessionStatus } from '../../../store/sessions/types.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { shownName } from '../../../core/contacts/shownName.ts';

// While a contact's chat is open and they are offline, check again this often.
const RETRY_MS = 20_000;

type Props = {
  id: string;
};

export const ChatPane = ({ id }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === id));
  const status = useAppSelector(state => state.sessions.status[id] ?? SessionStatus.Idle);
  const detail = useAppSelector(state => state.sessions.detail[id] ?? null);
  const log = useAppSelector(state => state.sessions.log[id]);
  const route = useAppSelector(state => state.sessions.route[id]);
  const [showLog, setShowLog] = useState(false);
  // The one worked out when we added each other, the same on both sides.
  const safetyCode = contact?.safety ? inviteSafetyCode(contact.safety) : null;
  // Open until the contact is verified, so a new contact shows the code right away.
  const [showSafety, setShowSafety] = useState(() => !contact?.verified);
  const connected = status === SessionStatus.Connected;
  // "yesterday" and "3 days ago" move on at midnight.
  const today = useToday();
  const relay = connected && route === SessionRoute.Relay;

  useEffect(() => {
    if (status !== SessionStatus.Offline) {
      return;
    }

    const timer = window.setInterval(() => void dispatch(connectContact(id)), RETRY_MS);

    return () => window.clearInterval(timer);
  }, [dispatch, id, status]);

  if (!contact) {
    return null;
  }

  const statusText = getStatusText(status, contact.lastConnected, today);
  const header = (
    <ChatHeader
      convKey={id}
      title={contactName(contact, t)}
      mood={contact.mood}
      subtitle={t(statusText)}
      connected={connected}
      avatar={<Avatar picture={contact.picture} name={shownName(contact)} size={36} />}
      actions={(
        <>
          {/* Its icon shows how the open connection travels: straight between the devices, or through the relay. */}
          <IconButton
            icon={relay ? 'cloud' : 'link'}
            label={t(connected ? (relay ? 'chat.logRelay' : 'chat.logDirect') : 'chat.log')}
            variant={showLog ? IconButtonVariant.Neutral : IconButtonVariant.Plain}
            onClick={() => setShowLog(!showLog)}
          />
          <IconButton
            icon={contact.verified ? 'shieldCheck' : 'shield'}
            label={t('chat.safetyCode')}
            variant={showSafety ? IconButtonVariant.Neutral : IconButtonVariant.Plain}
            onClick={() => setShowSafety(!showSafety)}
          />
        </>
      )}
    />
  );

  // Blocked: the chat stays readable, and the composer's place says so and offers to unblock.
  const closed = contact.blocked
    ? (
        <div className={styles.blocked}>
          <span>{t('chat.blocked')}</span>
          <button className={styles.retry} type="button" onClick={() => void dispatch(unblockContact(id))}>
            {t('contact.unblock')}
          </button>
        </div>
      )
    : undefined;

  return (
    <Conversation convKey={id} connected={connected} header={header} closed={closed}>
      {showSafety && (
        <SafetyPanel
          code={safetyCode}
          verified={contact.verified}
          onVerify={() => {
            dispatch(verifiedSet({ id, verified: true }));
            setShowSafety(false);
          }}
          onUnverify={() => dispatch(verifiedSet({ id, verified: false }))}
        />
      )}
      {!showSafety && !contact.verified && (
        <button className={styles.bar} type="button" onClick={() => setShowSafety(true)}>
          {t('chat.notVerified')}
        </button>
      )}
      {status === SessionStatus.Connecting && (
        <div className={styles.offline}>
          <span>{detail ? t(detail) : t('connect.connecting')}</span>
          <button className={styles.retry} type="button" onClick={() => setShowLog(!showLog)}>
            {t('connect.details')}
          </button>
        </div>
      )}
      {status === SessionStatus.Offline && (
        <div className={styles.offline}>
          <span>{detail ? t(detail) : t('connect.unreachable')}</span>
          <span className={styles.buttons}>
            <button className={styles.retry} type="button" onClick={() => setShowLog(!showLog)}>
              {t('connect.details')}
            </button>
            <button className={styles.retry} type="button" onClick={() => void dispatch(connectContact(id))}>
              {t('connect.tryAgain')}
            </button>
          </span>
        </div>
      )}
      {showLog && (
        <pre className={styles.log} aria-label={t('chat.log')}>{(log ?? [t('connect.logEmpty')]).join('\n')}</pre>
      )}
    </Conversation>
  );
};
