import { useState, type FormEvent } from 'react';
import { confirmIdentity } from '../../../core/identity/confirmIdentity.ts';
import { ProtectionMode } from '../../../core/identity/types.ts';
import { errorMessage } from '../../../store/thunks/app/errorMessage.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import styles from '../backup.module.css';
import { ButtonType } from '../../../ui/Button/ButtonType.ts';
import { TextFieldType } from '../../../ui/TextField/TextFieldType.ts';
import { useT } from '../../../hooks/useT.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import { ErrorText } from '../../../ui/ErrorText/ErrorText.tsx';
import { AutoComplete } from '../../../ui/TextField/AutoComplete.ts';

type Props = {
  onConfirmed: () => void;
};

// Asks for the passkey or passphrase again before a backup: someone holding the unlocked device for a moment must
// not be able to take every chat with them.
export const ConfirmIdentity = ({ onConfirmed }: Props) => {
  const t = useT();
  const mode = useAppSelector(state => state.app.mode);
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TextRef | null>(null);
  const withPassphrase = mode === ProtectionMode.Passphrase;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const secret = withPassphrase ? passphrase : undefined;

    try {
      await confirmIdentity(secret);
      onConfirmed();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={e => void submit(e)}>
      <p className={styles.text}>{t('confirmId.text')}</p>
      {withPassphrase && (
        <TextField
          label={t('confirmId.passphrase')}
          type={TextFieldType.Password}
          value={passphrase}
          autoFocus
          autoComplete={AutoComplete.CurrentPassword}
          error={error && t(error)}
          onChange={setPassphrase}
        />
      )}
      {error && !withPassphrase && <ErrorText>{t(error)}</ErrorText>}
      <Button type={ButtonType.Submit} wide disabled={busy || (withPassphrase && !passphrase)}>
        {t(withPassphrase ? 'confirmId.confirm' : 'confirmId.withPasskey')}
      </Button>
    </form>
  );
};
