import { NOTES_KEY } from '../../../core/chat/config.ts';
import { useT } from '../../../hooks/useT.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { cx } from '../../../utils/cx.ts';
import styles from '../ContactList/ContactList.module.css';

// Notes, the chat with yourself: always the first row of the chat list, also while it is empty. It is no contact, so it
// has no menu and can't be selected with other chats: while they are, it can't be opened, like the Archived row.
export const NotesRow = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const selected = useAppSelector(state => state.ui.selected === NOTES_KEY);
  const picking = useAppSelector(state => state.ui.chatPicking !== null);

  return (
    <button
      className={cx(styles.fixed, selected && styles.selected)}
      type="button"
      disabled={picking}
      aria-current={selected || undefined}
      onClick={() => dispatch(selectConversation(NOTES_KEY))}
    >
      <span className={styles.fixedIcon}><Icon name="bookmark" size={20} /></span>
      <span className={styles.fixedName}>{t('notes.title')}</span>
    </button>
  );
};
