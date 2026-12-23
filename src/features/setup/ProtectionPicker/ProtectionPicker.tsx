import { useEffect, useState, type FormEvent } from 'react';
import { isPasskeySupported } from '../../../core/identity/passkey/isPasskeySupported.ts';
import { estimateBits } from '../../../core/identity/passphrase/estimateBits.ts';
import { generatePassphrase } from '../../../core/identity/passphrase/generatePassphrase.ts';
import { WEAK_BITS } from '../../../core/identity/passphrase/WEAK_BITS.ts';
import { type ProtectionChoice, ProtectionMode } from '../../../core/identity/types.ts';
import { cx } from '../../../utils/cx.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import { OPTIONS } from './OPTIONS.ts';
import styles from './ProtectionPicker.module.css';
import { ButtonType } from '../../../ui/Button/ButtonType.ts';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { TextFieldType } from '../../../ui/TextField/TextFieldType.ts';
import { useT } from '../../../hooks/useT.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import { ErrorText } from '../../../ui/ErrorText/ErrorText.tsx';
import { AutoComplete } from '../../../ui/TextField/AutoComplete.ts';

type Props = {
  submitLabel: string;
  busy: boolean;
  error: TextRef | null;
  // The protection in use, when changing it from the settings.
  current?: ProtectionMode | null;
  onSubmit: (choice: ProtectionChoice) => void;
};

// Lets the user choose how the identity, contacts and chats are protected on this device.
export const ProtectionPicker = ({ submitLabel, busy, error, current, onSubmit }: Props) => {
  const t = useT();
  const [passkey, setPasskey] = useState<boolean | null>(null);
  const [mode, setMode] = useState<ProtectionMode | null>(null);
  const [passphrase, setPassphrase] = useState(generatePassphrase);
  const [visible, setVisible] = useState(true);
  const selected = mode ?? (passkey === false ? ProtectionMode.Passphrase : ProtectionMode.Passkey);
  const weak = estimateBits(passphrase) < WEAK_BITS;

  useEffect(() => {
    void isPasskeySupported().then(setPasskey);
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();

    onSubmit(selected === ProtectionMode.Passphrase
      ? { mode: ProtectionMode.Passphrase, passphrase }
      : { mode: selected });
  };

  return (
    <form className={styles.picker} onSubmit={submit}>
      {OPTIONS.map(option => (
        <label
          key={option.mode}
          className={cx(styles.option, selected === option.mode && styles.selected)}
        >
          <input
            type="radio"
            name="protection"
            value={option.mode}
            checked={selected === option.mode}
            disabled={option.mode === ProtectionMode.Passkey && passkey === false}
            onChange={() => setMode(option.mode)}
          />
          <span className={styles.text}>
            <b>{current === option.mode ? t('protection.current', { title: t(option.title) }) : t(option.title)}</b>
            <span>{t(option.text)}</span>
            {option.mode === ProtectionMode.Passkey && passkey === false && (
              <span className={styles.warn}>{t('protection.noPasskeys')}</span>
            )}
            {option.mode === ProtectionMode.Device && selected === ProtectionMode.Device && (
              <span className={styles.warn}>{t('protection.notRecommended')}</span>
            )}
          </span>
        </label>
      ))}

      {selected === ProtectionMode.Passphrase && (
        <TextField
          label={t('protection.passphrase.label')}
          type={visible ? TextFieldType.Text : TextFieldType.Password}
          value={passphrase}
          autoComplete={AutoComplete.NewPassword}
          onChange={setPassphrase}
          hint={weak
            ? <span className={styles.warn}>{t('protection.passphrase.weak')}</span>
            : t('protection.passphrase.hint')}
          action={(
            <>
              <Button variant={ButtonVariant.Secondary} onClick={() => setVisible(!visible)}>
                {visible ? t('protection.passphrase.hide') : t('protection.passphrase.show')}
              </Button>
              <Button variant={ButtonVariant.Secondary} onClick={() => setPassphrase(generatePassphrase())}>
                {t('protection.passphrase.new')}
              </Button>
            </>
          )}
        />
      )}

      <p className={styles.note}>{t('protection.note')}</p>

      {error && <ErrorText>{t(error)}</ErrorText>}

      <Button
        type={ButtonType.Submit}
        wide
        disabled={busy || (selected === ProtectionMode.Passphrase && !passphrase.trim())}
      >
        {busy ? t('common.pleaseWait') : submitLabel}
      </Button>
    </form>
  );
};
