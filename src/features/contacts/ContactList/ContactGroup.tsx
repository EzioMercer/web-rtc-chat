import type { Contact } from '../../../core/contacts/types.ts';
import { ContactRow } from '../ContactRow/ContactRow.tsx';
import styles from './ContactList.module.css';

type Props = {
  title: string | null;
  contacts: Contact[];
};

// Favourites or the other chats, newest message first (see chatList).
export const ContactGroup = ({ title, contacts }: Props) => {
  if (!contacts.length) {
    return null;
  }

  return (
    <div className={styles.group}>
      {title && <h2 className={styles.title}>{title}</h2>}
      {contacts.map(contact => <ContactRow key={contact.id} contact={contact} />)}
    </div>
  );
};
