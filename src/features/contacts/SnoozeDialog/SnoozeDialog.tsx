import { NO_END } from '../../../core/contacts/config.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { now } from '../../../core/time/now.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { snoozedSet } from '../../../store/contacts/contactsSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { LENGTHS } from './LENGTHS.ts';
import styles from './SnoozeDialog.module.css';

type Props = {
  // Those to snooze: none of them snoozed now.
  contacts: Contact[];
  onDone: () => void;
  onCancel: () => void;
};

// Snooze, for one chat or several: for how long, each choice a button that does it at once (see Contact.snoozedUntil).
export const SnoozeDialog = ({ contacts, onDone, onCancel }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const one = contacts.length === 1 ? contacts[0] : null;

  const snooze = (until: number) => {
    contacts.forEach(({ id }) => dispatch(snoozedSet({ id, until })));
    onDone();
  };

  return (
    <Dialog
      title={one
        ? t('contact.snooze.title', { name: contactName(one, t) })
        : t('contacts.snoozeMany.title', { count: contacts.length })}
      onClose={onCancel}
    >
      <p className={styles.text}>{t('contact.snooze.text')}</p>
      <div className={styles.lengths}>
        {LENGTHS.map(({ ms, text }) => (
          <Button key={ms} variant={ButtonVariant.Secondary} wide onClick={() => snooze(Math.round(now()) + ms)}>
            {t(text)}
          </Button>
        ))}
        <Button variant={ButtonVariant.Secondary} wide onClick={() => snooze(NO_END)}>
          {t('contact.snooze.noEnd')}
        </Button>
      </div>
    </Dialog>
  );
};
