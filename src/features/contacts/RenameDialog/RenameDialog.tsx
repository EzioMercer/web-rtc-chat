import { useState, type FormEvent } from 'react';
import { contactRenamed } from '../../../store/contacts/contactsSlice.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import { ButtonType } from '../../../ui/Button/ButtonType.ts';
import { useT } from '../../../hooks/useT.ts';
import { shownName } from '../../../core/contacts/shownName.ts';

type Props = {
  contact: Contact;
  // Closed without saving.
  onClose: () => void;
  onSaved: () => void;
};

export const RenameDialog = ({ contact, onClose, onSaved }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [name, setName] = useState(contact.name);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    dispatch(contactRenamed({ id: contact.id, name: name.trim() }));
    onSaved();
  };

  return (
    <Dialog title={t('rename.title')} onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'contents' }}>
        <TextField
          label={t('rename.name')}
          value={name}
          autoFocus
          // Left empty, the name they gave themselves is shown.
          placeholder={shownName({ ...contact, name: '' }) || t('nameForm.placeholder')}
          onChange={setName}
          hint={t('rename.hint')}
        />
        <Button type={ButtonType.Submit}>{t('rename.save')}</Button>
      </form>
    </Dialog>
  );
};
