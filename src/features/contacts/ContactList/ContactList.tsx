import { useEffect } from 'react';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { archiveShown } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { cx } from '../../../utils/cx.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { ContactGroup } from './ContactGroup.tsx';
import styles from './ContactList.module.css';
import { useUnread } from '../useUnread.ts';
import { ManualStatus } from '../../../store/manual/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { Rich } from '../../../ui/Rich/Rich.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { ArchivedRow } from '../ArchivedRow/ArchivedRow.tsx';
import { hasMessages } from '../../../store/chat/hasMessages.ts';

export const ContactList = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const list = useAppSelector(state => state.contacts.list);
  const selected = useAppSelector(state => state.ui.selected);
  const manualActive = useAppSelector(state => state.manual.status !== ManualStatus.Idle);
  const { count: manualUnread } = useUnread(MANUAL_KEY);
  const conversations = useAppSelector(state => state.chat.conversations);
  // Chats, not contacts: only those with messages, and the open one (a new contact's, or one opened from Contacts,
  // stays while it is open). The others are in Contacts.
  const listed = list.filter(contact => contact.id === selected || hasMessages(conversations[contact.id]));
  const archived = listed.filter(contact => contact.archived);
  const shown = listed.filter(contact => !contact.archived);
  const favourites = shown.filter(contact => contact.favourite);
  const others = shown.filter(contact => !contact.favourite);
  const archiveOpen = useAppSelector(state => state.ui.archiveOpen);

  // The last archived contact was unarchived (or deleted) while the archive was open: back to the others.
  useEffect(() => {
    if (archiveOpen && !archived.length) {
      dispatch(archiveShown(false));
    }
  }, [archiveOpen, archived.length, dispatch]);

  if (archiveOpen && archived.length) {
    return (
      <nav className={styles.list} aria-label={t('contacts.archived')}>
        <div className={styles.archiveHeader}>
          <IconButton icon="back" label={t('contacts.closeArchive')} onClick={() => dispatch(archiveShown(false))} />
          <h2 className={styles.archiveTitle}>{t('contacts.archived')}</h2>
        </div>
        <ContactGroup title={null} contacts={archived} />
      </nav>
    );
  }

  return (
    <nav className={styles.list} aria-label={t('contacts.label')}>
      {(manualActive || selected === MANUAL_KEY) && (
        <button
          className={cx(styles.manual, selected === MANUAL_KEY && styles.selected)}
          type="button"
          onClick={() => dispatch(selectConversation(MANUAL_KEY))}
        >
          <Icon name="link" />
          <span>{t('contacts.manual')}</span>
          {manualUnread > 0 && <span className={styles.unread}>{manualUnread}</span>}
        </button>
      )}
      {archived.length > 0 && <ArchivedRow />}
      <ContactGroup title={favourites.length ? t('contacts.favourites') : null} contacts={favourites} />
      <ContactGroup title={favourites.length && others.length ? t('contacts.others') : null} contacts={others} />
      {!list.length && (
        <p className={styles.empty}>
          <Rich text={t('contacts.empty')} parts={{ add: <b>{t('contacts.emptyAdd')}</b> }} />
        </p>
      )}
      {list.length > 0 && !listed.length && <p className={styles.empty}>{t('contacts.noChats')}</p>}
    </nav>
  );
};
