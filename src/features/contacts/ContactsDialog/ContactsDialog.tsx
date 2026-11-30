import { useState } from 'react';
import { contactName } from '../../../store/contacts/contactName.ts';
import { shownName } from '../../../store/contacts/shownName.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import { useT } from '../../../hooks/useT.ts';
import { matchesContact } from '../matchesContact.ts';
import styles from './ContactsDialog.module.css';

type Props = {
  onClose: () => void;
};

// Everyone we added, archived and blocked ones too, by name from A to Z, with a search over names and phone numbers.
// A tap opens their chat.
export const ContactsDialog = ({ onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const list = useAppSelector(state => state.contacts.list);
  const language = useAppSelector(state => state.app.language);
  const [query, setQuery] = useState('');
  const collator = new Intl.Collator(language);
  const shown = list
    .filter(contact => matchesContact(contact, query))
    .map(contact => ({ contact, name: contactName(contact, t) }))
    .sort((a, b) => collator.compare(a.name, b.name));

  const open = (id: string) => {
    dispatch(selectConversation(id));
    onClose();
  };

  return (
    <Dialog title={t('contactList.title')} onClose={onClose}>
      {!list.length && <p className={styles.none}>{t('contactList.empty')}</p>}
      {list.length > 0 && (
        <>
          <TextField
            label={t('contactList.search')}
            value={query}
            onChange={setQuery}
            placeholder={t('contactList.searchPlaceholder')}
            autoFocus
          />
          <ul className={styles.list}>
            {shown.map(({ contact, name }) => (
              <li key={contact.id}>
                <button
                  className={styles.row}
                  type="button"
                  aria-label={contact.blocked ? t('contact.blockedName', { name }) : name}
                  onClick={() => open(contact.id)}
                >
                  <Avatar picture={contact.picture} name={shownName(contact)} size={36} className={styles.avatar} />
                  <span className={styles.title}>
                    <span className={styles.name}>{name}</span>
                    {contact.mood && <span className={styles.mood}>{contact.mood}</span>}
                  </span>
                  {contact.archived && (
                    <span className={styles.archived} title={t('contacts.archived')}>
                      <Icon name="archive" size={16} />
                    </span>
                  )}
                  {contact.blocked && (
                    <span className={styles.blocked} title={t('contact.blocked')}>
                      <Icon name="block" size={16} />
                    </span>
                  )}
                </button>
              </li>
            ))}
            {!shown.length && <li className={styles.none}>{t('contactList.none')}</li>}
          </ul>
        </>
      )}
    </Dialog>
  );
};
