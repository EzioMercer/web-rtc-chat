import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Select } from '../../../ui/Select/Select.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import styles from './ContactNameForm.module.css';
import { ButtonType } from '../../../ui/Button/ButtonType.ts';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { ErrorText } from '../../../ui/ErrorText/ErrorText.tsx';

type Props = {
  submitLabel: string;
  busy?: boolean;
  error?: TextRef | null;
  children?: ReactNode;
  onSubmit: (name: string, replaceId: string | null) => void;
  onCancel: () => void;
  cancelLabel?: string;
};

// Names a new contact (or leaves it to the name they gave themselves), and optionally marks it as an existing contact
// who has a new identity (e.g. a new phone).
export const ContactNameForm = ({ submitLabel, busy, error, children, onSubmit, onCancel, cancelLabel }: Props) => {
  const t = useT();
  const contacts = useAppSelector(state => state.contacts.list);
  const [name, setName] = useState('');
  const [replaceId, setReplaceId] = useState('');
  const selectId = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(name, replaceId || null);
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      {children}
      <TextField
        label={t('nameForm.name')}
        value={name}
        autoFocus
        placeholder={t('nameForm.placeholder')}
        hint={t('nameForm.hint')}
        onChange={setName}
      />
      {contacts.length > 0 && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor={selectId}>{t('nameForm.thisIs')}</label>
          <Select
            id={selectId}
            label={t('nameForm.thisIs')}
            value={replaceId}
            options={[
              { value: '', label: t('nameForm.new') },
              ...contacts.map(contact => ({
                value: contact.id,
                label: t('nameForm.newDevice', { name: contactName(contact, t) }),
              })),
            ]}
            onChange={setReplaceId}
          />
        </div>
      )}
      {error && <ErrorText>{t(error)}</ErrorText>}
      <Button type={ButtonType.Submit} disabled={busy}>
        {busy ? t('common.pleaseWait') : submitLabel}
      </Button>
      <Button variant={ButtonVariant.Secondary} onClick={onCancel}>{cancelLabel ?? t('common.cancel')}</Button>
    </form>
  );
};
