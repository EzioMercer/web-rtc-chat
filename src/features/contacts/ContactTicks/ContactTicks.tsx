import { useState } from 'react';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { shownName } from '../../../core/contacts/shownName.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { Status } from '../../../ui/Status/Status.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import { plainText } from '../../../utils/plainText.ts';
import { matchesContact } from '../matchesContact.ts';
import styles from './ContactTicks.module.css';

type Props = {
  contacts: Contact[];
  // Notes too, as the first one (NOTES_KEY).
  notes?: boolean;
  // The ids ticked.
  chosen: string[];
  onChange: (chosen: string[]) => void;
};

// Contacts to tick, from A to Z, with a search over names and phone numbers. One ticked stays so while the search
// hides it.
export const ContactTicks = ({ contacts, notes = false, chosen, onChange }: Props) => {
  const t = useT();
  const language = useAppSelector(state => state.app.language);
  const [query, setQuery] = useState('');
  const collator = new Intl.Collator(language);
  const shown = contacts
    .filter(contact => matchesContact(contact, query))
    .map(contact => ({ contact, name: contactName(contact, t) }))
    .sort((a, b) => collator.compare(a.name, b.name));
  const notesShown = notes && plainText(t('notes.title')).includes(plainText(query.trim()));

  const toggle = (id: string, on: boolean) => {
    onChange(on ? [...chosen, id] : chosen.filter(other => other !== id));
  };

  return (
    <>
      <TextField
        label={t('contactList.search')}
        value={query}
        onChange={setQuery}
        placeholder={t('contactList.searchPlaceholder')}
      />
      <ul className={styles.list}>
        {notesShown && (
          <li>
            <label className={styles.row}>
              <input
                type="checkbox"
                checked={chosen.includes(NOTES_KEY)}
                onChange={e => toggle(NOTES_KEY, e.target.checked)}
              />
              <Avatar icon="bookmark" size={36} />
              <span className={styles.name}>{t('notes.title')}</span>
            </label>
          </li>
        )}
        {shown.map(({ contact, name }) => (
          <li key={contact.id}>
            <label className={styles.row}>
              <input
                type="checkbox"
                checked={chosen.includes(contact.id)}
                onChange={e => toggle(contact.id, e.target.checked)}
              />
              <Avatar picture={contact.picture} name={shownName(contact)} size={36} />
              <span className={styles.name} dir="auto">{name}</span>
              {contact.mood && <span className={styles.mood}>{contact.mood}</span>}
              {contact.blocked && (
                <span className={styles.blocked} role="img" title={t('contact.blocked')}>
                  <Icon name="block" size={16} />
                </span>
              )}
            </label>
          </li>
        ))}
      </ul>
      <Status className={styles.none}>{!shown.length && !notesShown && t('contactList.none')}</Status>
    </>
  );
};
