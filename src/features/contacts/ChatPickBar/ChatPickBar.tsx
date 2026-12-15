import { useEffect, useState } from 'react';
import { useT } from '../../../hooks/useT.ts';
import { chatList } from '../../../store/contacts/chatList.ts';
import { chatPickEnded } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import type { IconName } from '../../../ui/Icon/paths.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { ContactAction } from '../ContactActions/ContactAction.ts';
import { useContactActions } from '../ContactActions/useContactActions.tsx';
import { ContactMenu } from '../ContactMenu/ContactMenu.tsx';
import styles from './ChatPickBar.module.css';

// The actions with a button of their own on the bar; the others are in its menu.
const BUTTONS: Partial<Record<ContactAction, IconName>> = {
  [ContactAction.Read]: 'checkAll',
  [ContactAction.Archive]: 'archive',
  [ContactAction.Unarchive]: 'archive',
  [ContactAction.RemoveChat]: 'trash',
};

const QUICK = Object.keys(BUTTONS).map(Number) as ContactAction[];

// In place of the sidebar's header while chats are selected (see ContactRow): how many, and everything a chat's menu
// offers, done to them all (see contactActions). Only the chats shown count: the others' or the archived ones'. X,
// Escape and the back gesture (see useBackFromPick) end the selection, and so does anything done.
export const ChatPickBar = () => {
  const t = useT();
  const dispatch = useAppDispatch();
  const ids = useAppSelector(state => state.ui.chatPicking);
  const list = useAppSelector(state => state.contacts.list);
  const chat = useAppSelector(state => state.chat);
  const selected = useAppSelector(state => state.ui.selected);
  const archiveOpen = useAppSelector(state => state.ui.archiveOpen);
  const [menu, setMenu] = useState(false);
  const picked = chatList(list, chat, selected)
    .filter(contact => contact.archived === archiveOpen && ids?.includes(contact.id));
  const count = picked.length;

  const end = () => dispatch(chatPickEnded());

  const { actions, label, run, dialog } = useContactActions(picked, end, () => undefined);

  // All of them gone (deleted, their chats deleted on the other side): nothing is selected any more.
  useEffect(() => {
    if (ids && !count) {
      dispatch(chatPickEnded());
    }
  }, [dispatch, ids, count]);

  // Escape ends it, unless it closes a window over it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        dispatch(chatPickEnded());
      }
    };

    document.addEventListener('keydown', onKey);

    return () => document.removeEventListener('keydown', onKey);
  }, [dispatch]);

  return (
    <div className={styles.bar}>
      <IconButton icon="close" label={t('pick.close')} onClick={end} />
      <span className={styles.count} aria-live="polite">{t('pick.count', { count })}</span>
      <div className={styles.actions}>
        {actions.filter(action => BUTTONS[action]).map(action => (
          <IconButton
            key={action}
            icon={BUTTONS[action] as IconName}
            label={t(label(action))}
            onClick={() => run(action)}
          />
        ))}
        {/* Kept from the menu's own "click beside it closes it", so a second press closes it rather than reopening. */}
        <span className={styles.more} onPointerDown={e => e.stopPropagation()}>
          <IconButton icon="more" label={t('pick.more')} onClick={() => setMenu(!menu)} />
        </span>
      </div>
      {menu && (
        <ContactMenu contacts={picked} onClose={() => setMenu(false)} onDone={end} omit={QUICK} />
      )}
      {dialog}
    </div>
  );
};
