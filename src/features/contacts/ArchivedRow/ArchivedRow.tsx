import { archiveShown } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { useT } from '../../../hooks/useT.ts';
import { useArchivedUnread } from '../useArchivedUnread.ts';
import styles from '../ContactList/ContactList.module.css';

// The one row standing for every archived contact, with what is unread in their chats together: a count, or a dot
// when one was only marked as unread.
export const ArchivedRow = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const { count, dot } = useArchivedUnread();

  return (
    <button
      className={styles.archived}
      type="button"
      aria-label={count > 0
        ? t('contacts.archivedUnreadCount', { count })
        : dot ? t('contacts.archivedUnread') : t('contacts.archived')}
      onClick={() => dispatch(archiveShown(true))}
    >
      <span className={styles.archivedIcon}><Icon name="archive" size={20} /></span>
      <span className={styles.archivedName}>{t('contacts.archived')}</span>
      {(count > 0 || dot) && <span className={styles.unread} aria-hidden="true">{count || null}</span>}
    </button>
  );
};
