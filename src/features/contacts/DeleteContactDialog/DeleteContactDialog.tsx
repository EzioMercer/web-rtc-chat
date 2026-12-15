import type { Contact } from '../../../core/contacts/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { deleteContact } from '../../../store/thunks/contact/deleteContact.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';

type Props = {
  contacts: Contact[];
  onDone: () => void;
  onCancel: () => void;
};

// Delete contact, for one or several: asked first, as only a new invite brings one back.
export const DeleteContactDialog = ({ contacts, onDone, onCancel }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const one = contacts.length === 1 ? contacts[0] : null;

  return (
    <Dialog
      title={one
        ? t('contact.delete.title', { name: contactName(one, t) })
        : t('contacts.deleteMany.title', { count: contacts.length })}
      onClose={onCancel}
    >
      <p>{t(one ? 'contact.delete.text' : 'contacts.deleteMany.text')}</p>
      <Button
        variant={ButtonVariant.Danger}
        onClick={() => {
          contacts.forEach(({ id }) => dispatch(deleteContact(id)));
          onDone();
        }}
      >
        {t('contact.delete.confirm')}
      </Button>
      <Button variant={ButtonVariant.Secondary} onClick={onCancel}>{t('common.cancel')}</Button>
    </Dialog>
  );
};
