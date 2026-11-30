import { useEffect, useRef, useState } from 'react';
import { chatsRead, markedUnread } from '../../../store/chat/chatSlice.ts';
import { favouriteToggled } from '../../../store/contacts/contactsSlice.ts';
import type { Contact } from '../../../store/contacts/types.ts';
import { clearConversation } from '../../../store/thunks/chat/clearConversation.ts';
import { deleteContact } from '../../../store/thunks/contact/deleteContact.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { RenameDialog } from '../RenameDialog/RenameDialog.tsx';
import { useUnread } from '../useUnread.ts';
import styles from './ContactMenu.module.css';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';

type Props = {
  contact: Contact;
  onClose: () => void;
};

// Mark as read or unread, rename, favourite, clear and delete, for one contact.
enum MenuDialog {
  Rename,
  Delete,
}

export const ContactMenu = ({ contact, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [dialog, setDialog] = useState<MenuDialog | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { count, dot } = useUnread(contact.id);
  const unread = count > 0 || dot;

  // Clicking anywhere else closes the menu (unless a dialog from it is open).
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

  if (dialog === MenuDialog.Rename) {
    return <RenameDialog contact={contact} onClose={onClose} />;
  }

  if (dialog === MenuDialog.Delete) {
    return (
      <Dialog title={t('contact.delete.title', { name: contactName(contact, t) })} onClose={onClose}>
        <p>{t('contact.delete.text')}</p>
        <Button
          variant={ButtonVariant.Danger}
          onClick={() => {
            dispatch(deleteContact(contact.id));
            onClose();
          }}
        >
          {t('contact.delete.confirm')}
        </Button>
        <Button variant={ButtonVariant.Secondary} onClick={onClose}>{t('common.cancel')}</Button>
      </Dialog>
    );
  }

  return (
    <div
      ref={ref}
      className={styles.menu}
      role="menu"
      onClick={e => e.stopPropagation()}
      onPointerDown={e => e.stopPropagation()}
    >
      <button
        className={styles.item}
        type="button"
        role="menuitem"
        onClick={() => {
          dispatch(unread ? chatsRead([contact.id]) : markedUnread(contact.id));
          onClose();
        }}
      >
        {t(unread ? 'contact.markRead' : 'contact.markUnread')}
      </button>
      <button className={styles.item} type="button" role="menuitem" onClick={() => setDialog(MenuDialog.Rename)}>
        {t('contact.rename')}
      </button>
      <button
        className={styles.item}
        type="button"
        role="menuitem"
        onClick={() => {
          dispatch(favouriteToggled(contact.id));
          onClose();
        }}
      >
        {t(contact.favourite ? 'contact.unfavourite' : 'contact.favourite')}
      </button>
      <button
        className={styles.item}
        type="button"
        role="menuitem"
        onClick={() => {
          dispatch(clearConversation(contact.id));
          onClose();
        }}
      >
        {t('contact.clear')}
      </button>
      <button className={styles.item} type="button" role="menuitem" onClick={() => setDialog(MenuDialog.Delete)}>
        <span className={styles.danger}>{t('contact.delete')}</span>
      </button>
    </div>
  );
};
