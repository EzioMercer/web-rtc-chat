import type { Contact } from '../../../core/contacts/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import type { IconName } from '../../../ui/Icon/paths.ts';
import { useSnoozeText } from '../SnoozeMark/useSnoozeText.ts';
import styles from './ContactDialog.module.css';

type Props = {
  contact: Contact;
};

// What a contact is to us (favourite, verified, snoozed, archived, blocked), under their name on their page.
export const ContactMarks = ({ contact }: Props) => {
  const t = useT();
  const snooze = useSnoozeText(contact);

  const marks: { icon: IconName; text: string | false }[] = [
    { icon: 'star', text: contact.favourite && t('contact.isFavourite') },
    { icon: 'shieldCheck', text: contact.verified && t('contact.verified') },
    { icon: 'bellOff', text: snooze ?? false },
    { icon: 'archive', text: contact.archived && t('contacts.archived') },
    { icon: 'block', text: contact.blocked && t('contact.blocked') },
  ];

  return (
    // Said when the menu changes them.
    <ul className={styles.marks} aria-live="polite">
      {marks.map(({ icon, text }) => text && (
        <li key={icon}>
          <Icon name={icon} size={16} />
          {text}
        </li>
      ))}
    </ul>
  );
};
