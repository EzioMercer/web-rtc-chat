import { useEffect, useRef, useState } from 'react';
import { chatsRead, markedUnread } from '../../../store/chat/chatSlice.ts';
import { archivedSet, favouriteToggled } from '../../../store/contacts/contactsSlice.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { deleteChatForEveryone } from '../../../store/thunks/chat/deleteChatForEveryone.ts';
import { removeChat } from '../../../store/thunks/chat/removeChat.ts';
import { blockContact } from '../../../store/thunks/contact/blockContact.ts';
import { deleteContact } from '../../../store/thunks/contact/deleteContact.ts';
import { unblockContact } from '../../../store/thunks/contact/unblockContact.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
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

// Mark as read or unread, rename, favourite, archive, delete the chat, block and delete the contact. Delete chat can
// also delete it for everyone (a box in its question), not while they are blocked: it tells them. Block can delete the
// chat too, here or for everyone.
enum MenuDialog {
  Rename,
  Delete,
  Block,
  RemoveChat,
}

export const ContactMenu = ({ contact, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [dialog, setDialog] = useState<MenuDialog | null>(null);
  // "Delete chat" ticked in Block's question.
  const [deleting, setDeleting] = useState(false);
  // "Delete for everyone" ticked in Delete chat's question, or under Block's "Delete chat".
  const [everyone, setEveryone] = useState(false);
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

  if (dialog === MenuDialog.Block) {
    const forEveryone = deleting && everyone;

    return (
      <ConfirmDialog
        title={t('contact.block.title', { name: contactName(contact, t) })}
        confirmLabel={t(deleting ? 'contact.block.confirmDelete' : 'contact.block.confirm')}
        danger
        option={(
          <div className={styles.options}>
            <Checkbox checked={deleting} onChange={setDeleting}>{t('contact.block.deleteChat')}</Checkbox>
            {deleting && (
              <div className={styles.nested}>
                <Checkbox checked={everyone} onChange={setEveryone}>{t('contact.block.everyone')}</Checkbox>
              </div>
            )}
          </div>
        )}
        onConfirm={() => {
          if (forEveryone) {
            void dispatch(deleteChatForEveryone(contact.id, true));
          } else {
            dispatch(blockContact(contact.id));

            if (deleting) {
              dispatch(removeChat(contact.id));
            }
          }

          onClose();
        }}
        onCancel={onClose}
      >
        {t(forEveryone ? 'contact.block.textEveryone' : deleting ? 'contact.block.textDelete' : 'contact.block.text')}
      </ConfirmDialog>
    );
  }

  if (dialog === MenuDialog.RemoveChat) {
    return (
      <ConfirmDialog
        title={t('contact.removeChat.title', { name: contactName(contact, t) })}
        confirmLabel={t('contact.removeChat.confirm')}
        danger
        option={!contact.blocked && (
          <Checkbox checked={everyone} onChange={setEveryone}>{t('contact.removeChat.everyone')}</Checkbox>
        )}
        onConfirm={() => {
          dispatch(everyone && !contact.blocked ? deleteChatForEveryone(contact.id) : removeChat(contact.id));
          onClose();
        }}
        onCancel={onClose}
      >
        {t(everyone && !contact.blocked ? 'contact.removeChat.textEveryone' : 'contact.removeChat.text')}
      </ConfirmDialog>
    );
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
      {/* Only the list changes, so it doesn't ask first. */}
      <button
        className={styles.item}
        type="button"
        role="menuitem"
        onClick={() => {
          dispatch(archivedSet({ id: contact.id, archived: !contact.archived }));
          onClose();
        }}
      >
        {t(contact.archived ? 'contact.unarchive' : 'contact.archive')}
      </button>
      <button className={styles.item} type="button" role="menuitem" onClick={() => setDialog(MenuDialog.RemoveChat)}>
        <span className={styles.danger}>{t('contact.removeChat')}</span>
      </button>
      {/* Blocking asks first; unblocking doesn't. */}
      <button
        className={styles.item}
        type="button"
        role="menuitem"
        onClick={() => {
          if (!contact.blocked) {
            setDialog(MenuDialog.Block);

            return;
          }

          void dispatch(unblockContact(contact.id));
          onClose();
        }}
      >
        {contact.blocked
          ? t('contact.unblock')
          : <span className={styles.danger}>{t('contact.block')}</span>}
      </button>
      <button className={styles.item} type="button" role="menuitem" onClick={() => setDialog(MenuDialog.Delete)}>
        <span className={styles.danger}>{t('contact.delete')}</span>
      </button>
    </div>
  );
};
