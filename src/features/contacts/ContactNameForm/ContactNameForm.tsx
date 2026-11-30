import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import styles from './ContactNameForm.module.css';
import { ButtonType } from '../../../ui/Button/ButtonType.ts';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import { contactName } from '../../../store/contacts/contactName.ts';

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
          <label htmlFor={selectId}>{t('nameForm.thisIs')}</label>
          <select
            id={selectId}
            className={styles.select}
            value={replaceId}
            onChange={e => setReplaceId(e.target.value)}
          >
            <option value="">{t('nameForm.new')}</option>
            {contacts.map(contact => (
              <option key={contact.id} value={contact.id}>
                {t('nameForm.newDevice', { name: contactName(contact, t) })}
              </option>
            ))}
          </select>
        </div>
      )}
      {error && <p className={styles.error}>{t(error)}</p>}
      <Button type={ButtonType.Submit} disabled={busy}>
        {busy ? t('common.pleaseWait') : submitLabel}
      </Button>
      <Button variant={ButtonVariant.Secondary} onClick={onCancel}>{cancelLabel ?? t('common.cancel')}</Button>
    </form>
  );
};
