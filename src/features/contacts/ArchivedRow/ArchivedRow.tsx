import { archiveShown } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { useT } from '../../../hooks/useT.ts';
import { UnreadBadge } from '../UnreadBadge/UnreadBadge.tsx';
import { useArchivedUnread } from '../useArchivedUnread.ts';
import styles from '../ContactList/ContactList.module.css';

// The one row standing for every archived contact, with what is unread in their chats together: a count, or a dot
// when one was only marked as unread, grey when all of those chats are snoozed. While chats are selected it can't be
// opened: the selection is in this list.
export const ArchivedRow = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const { count, dot, quiet } = useArchivedUnread();
  const picking = useAppSelector(state => state.ui.chatPicking !== null);

  return (
    <button
      className={styles.fixed}
      type="button"
      disabled={picking}
      aria-label={count > 0
        ? t('contacts.archivedUnreadCount', { count })
        : dot ? t('contacts.archivedUnread') : t('contacts.archived')}
      onClick={() => dispatch(archiveShown(true))}
    >
      <span className={styles.fixedIcon}><Icon name="archive" size={20} /></span>
      <span className={styles.fixedName}>{t('contacts.archived')}</span>
      {/* A word of its own, not the end of the one before. */}
      {' '}
      {(count > 0 || dot) && <UnreadBadge count={count} quiet={quiet} />}
    </button>
  );
};
