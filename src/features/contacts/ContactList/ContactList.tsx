import { useEffect } from 'react';
import { shallowEqual } from 'react-redux';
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
import { NotesRow } from '../NotesRow/NotesRow.tsx';
import { ArchivedRow } from '../ArchivedRow/ArchivedRow.tsx';
import { UnreadBadge } from '../UnreadBadge/UnreadBadge.tsx';
import { chatList } from '../../../store/contacts/chatList.ts';

export const ContactList = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const list = useAppSelector(state => state.contacts.list);
  const manualOpen = useAppSelector(state => state.ui.selected === MANUAL_KEY);
  const manualActive = useAppSelector(state => state.manual.status !== ManualStatus.Idle);
  const { count: manualUnread } = useUnread(MANUAL_KEY);
  // Chats, not contacts (see chatList). Only who is in it and in what order: what else changes in a chat is its row's.
  const listed = useAppSelector(
    state => chatList(state.contacts.list, state.chat, state.ui.selected),
    shallowEqual,
  );
  const archived = listed.filter(contact => contact.archived);
  const shown = listed.filter(contact => !contact.archived);
  const favourites = shown.filter(contact => contact.favourite);
  const others = shown.filter(contact => !contact.favourite);
  const archiveOpen = useAppSelector(state => state.ui.archiveOpen);
  // While chats are selected the list shown stays: the selection is in it (X ends it first).
  const picking = useAppSelector(state => state.ui.chatPicking !== null);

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
          {!picking && (
            <IconButton icon="back" label={t('contacts.closeArchive')} onClick={() => dispatch(archiveShown(false))} />
          )}
          <h2 className={styles.archiveTitle}>{t('contacts.archived')}</h2>
        </div>
        <ContactGroup title={null} contacts={archived} />
      </nav>
    );
  }

  return (
    <nav className={styles.list} aria-label={t('contacts.label')}>
      <NotesRow />
      {(manualActive || manualOpen) && (
        <button
          className={cx(styles.manual, manualOpen && styles.selected)}
          type="button"
          aria-label={manualUnread > 0
            ? t('contact.unreadCount', { name: t('contacts.manual'), count: manualUnread })
            : undefined}
          aria-current={manualOpen || undefined}
          onClick={() => dispatch(selectConversation(MANUAL_KEY))}
        >
          <Icon name="link" />
          <span>{t('contacts.manual')}</span>
          {' '}
          {manualUnread > 0 && <UnreadBadge count={manualUnread} />}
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
