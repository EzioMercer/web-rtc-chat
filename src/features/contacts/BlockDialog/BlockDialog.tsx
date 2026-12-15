import { useState } from 'react';
import type { Contact } from '../../../core/contacts/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { deleteChatForEveryone } from '../../../store/thunks/chat/deleteChatForEveryone.ts';
import { removeChat } from '../../../store/thunks/chat/removeChat.ts';
import { blockContact } from '../../../store/thunks/contact/blockContact.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import styles from './BlockDialog.module.css';

type Props = {
  // Those to block: none of them blocked yet.
  contacts: Contact[];
  onDone: () => void;
  onCancel: () => void;
};

// Block, for one contact or several: asked first. Its boxes delete their chats too, here or for everyone; for
// everyone, each is still reached for that alone until they confirm it (see deleteChatForEveryone).
export const BlockDialog = ({ contacts, onDone, onCancel }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  // "Delete chat", and "Delete for everyone" under it.
  const [deleting, setDeleting] = useState(false);
  const [everyone, setEveryone] = useState(false);
  const forEveryone = deleting && everyone;
  const one = contacts.length === 1 ? contacts[0] : null;

  const text = () => {
    if (one) {
      return t(forEveryone
        ? 'contact.block.textEveryone'
        : deleting ? 'contact.block.textDelete' : 'contact.block.text');
    }

    return t(forEveryone
      ? 'contacts.blockMany.textEveryone'
      : deleting ? 'contacts.blockMany.textDelete' : 'contacts.blockMany.text');
  };

  return (
    <ConfirmDialog
      title={one
        ? t('contact.block.title', { name: contactName(one, t) })
        : t('contacts.blockMany.title', { count: contacts.length })}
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
        contacts.forEach(({ id }) => {
          if (forEveryone) {
            void dispatch(deleteChatForEveryone(id, true));

            return;
          }

          dispatch(blockContact(id));

          if (deleting) {
            dispatch(removeChat(id));
          }
        });
        onDone();
      }}
      onCancel={onCancel}
    >
      {text()}
    </ConfirmDialog>
  );
};
