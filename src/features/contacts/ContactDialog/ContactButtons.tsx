import type { Contact } from '../../../core/contacts/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { cx } from '../../../utils/cx.ts';
import { ContactAction } from '../ContactActions/ContactAction.ts';
import { useContactActions } from '../ContactActions/useContactActions.tsx';
import styles from './ContactDialog.module.css';

type Props = {
  contact: Contact;
};

// This page itself, and what is about the chat list.
const ELSEWHERE = new Set([ContactAction.Info, ContactAction.Read, ContactAction.Unread]);

const nothing = () => undefined;

// What can be done with the contact (as in their menu, see contactActions): the page stays open after it.
export const ContactButtons = ({ contact }: Props) => {
  const t = useT();
  const { actions, label, danger, run, dialog } = useContactActions([contact], nothing, nothing);

  return (
    <>
      <div className={styles.actions} role="group" aria-label={t('contact.options', { name: contactName(contact, t) })}>
        {actions.filter(action => !ELSEWHERE.has(action)).map((action, i) => (
          // By its place: one that turns into its opposite (Archive, Unarchive) stays the same button, with the focus.
          <button
            key={i}
            className={cx(styles.action, danger(action) && styles.danger)}
            type="button"
            onClick={() => run(action)}
          >
            {label(action)}
          </button>
        ))}
      </div>
      {dialog}
    </>
  );
};
