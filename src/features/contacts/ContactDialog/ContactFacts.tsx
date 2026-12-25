import { shownName } from '../../../core/contacts/shownName.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { birthdayText } from './birthdayText.ts';
import styles from './ContactDialog.module.css';
import { usePhoneText } from './usePhoneText.ts';

type Props = {
  contact: Contact;
};

// What a contact told us of themselves, but for the picture and the mood: the name they gave themselves (where we call
// them something else), their description, phone number and birthday. Nothing when they gave none. What they wrote is
// in a <bdi>, not a line with dir="auto": it reads its own way but stays under its label.
export const ContactFacts = ({ contact }: Props) => {
  const t = useT();
  const format = useFormat();
  const { about, phone = '', birthday } = contact;
  const phoneText = usePhoneText(phone);
  const theirs = shownName({ ...contact, name: '' });
  const theirName = theirs === shownName(contact) ? '' : theirs;

  if (!theirName && !about && !phone && !birthday) {
    return null;
  }

  return (
    <dl className={styles.facts}>
      {theirName && (
        <div className={styles.long}>
          <dt>{t('contactPage.theirName')}</dt>
          <dd><bdi>{theirName}</bdi></dd>
        </div>
      )}
      {about && (
        <div className={styles.long}>
          <dt>{t('info.description')}</dt>
          <dd className={styles.about}><bdi>{about}</bdi></dd>
        </div>
      )}
      {phone && (
        <div>
          <dt>{t('phone.label')}</dt>
          <dd><a className={styles.phone} href={`tel:${phone}`} dir="ltr">{phoneText}</a></dd>
        </div>
      )}
      {birthday && (
        <div>
          <dt>{t('birthday.label')}</dt>
          <dd>{birthdayText(format, birthday)}</dd>
        </div>
      )}
    </dl>
  );
};
