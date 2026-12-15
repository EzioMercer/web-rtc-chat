import { useEffect, useRef } from 'react';
import type { Contact } from '../../../core/contacts/types.ts';
import { useT } from '../../../hooks/useT.ts';
import type { ContactAction } from '../ContactActions/ContactAction.ts';
import { useContactActions } from '../ContactActions/useContactActions.tsx';
import styles from './ContactMenu.module.css';

type Props = {
  // One chat's, or the selected chats' (see ChatPickBar).
  contacts: Contact[];
  // The menu closes, nothing done (a click beside it, a question cancelled).
  onClose: () => void;
  // Something was done; closing the menu if not given.
  onDone?: () => void;
  // One chat's menu: Select starts selecting chats with it.
  onSelect?: () => void;
  // Shown elsewhere (the bar's own buttons).
  omit?: ContactAction[];
};

// The actions on a chat (see contactActions), or on the selected chats: Select (one chat's), mark as read or unread,
// rename (one only), favourite, archive, delete the chat, block and delete the contact. Those that delete or block
// ask first, the menu giving way to the question.
export const ContactMenu = ({ contacts, onClose, onDone = onClose, onSelect, omit = [] }: Props) => {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const { actions, label, danger, run, dialog } = useContactActions(contacts, onDone, onClose);

  // Clicking anywhere else closes the menu (unless a question from it is open).
  useEffect(() => {
    if (dialog) {
      return;
    }

    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('pointerdown', onDown);

    return () => document.removeEventListener('pointerdown', onDown);
  }, [dialog, onClose]);

  if (dialog) {
    return dialog;
  }

  return (
    <div
      ref={ref}
      className={styles.menu}
      role="menu"
      onClick={e => e.stopPropagation()}
      onPointerDown={e => e.stopPropagation()}
    >
      {onSelect && (
        <button className={styles.item} type="button" role="menuitem" onClick={onSelect}>{t('menu.select')}</button>
      )}
      {actions.filter(action => !omit.includes(action)).map(action => (
        <button key={action} className={styles.item} type="button" role="menuitem" onClick={() => run(action)}>
          {danger(action) ? <span className={styles.danger}>{t(label(action))}</span> : t(label(action))}
        </button>
      ))}
    </div>
  );
};
