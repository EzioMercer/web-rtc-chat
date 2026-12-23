import { useState } from 'react';
import { estimateBits } from '../../../core/identity/passphrase/estimateBits.ts';
import { generatePassphrase } from '../../../core/identity/passphrase/generatePassphrase.ts';
import { WEAK_BITS } from '../../../core/identity/passphrase/WEAK_BITS.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import styles from '../backup.module.css';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { TextFieldType } from '../../../ui/TextField/TextFieldType.ts';
import { useT } from '../../../hooks/useT.ts';
import { AutoComplete } from '../../../ui/TextField/AutoComplete.ts';

type Props = {
  password: string;
  repeat: string;
  onChange: (password: string, repeat: string) => void;
};

// The backup's own password, typed twice (or a suggested one), with a warning when it looks weak.
export const NewPasswordFields = ({ password, repeat, onChange }: Props) => {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const weak = password.length > 0 && estimateBits(password) < WEAK_BITS;
  const mismatch = repeat.length > 0 && repeat !== password;

  const suggest = () => {
    const words = generatePassphrase();

    setVisible(true);
    onChange(words, words);
  };

  return (
    <>
      <TextField
        label={t('password.label')}
        type={visible ? TextFieldType.Text : TextFieldType.Password}
        value={password}
        autoComplete={AutoComplete.NewPassword}
        onChange={value => onChange(value, repeat)}
        hint={weak
          ? <span className={styles.warn}>{t('password.weak')}</span>
          : t('password.hint')}
        action={(
          <>
            <Button variant={ButtonVariant.Secondary} onClick={() => setVisible(!visible)}>
              {t(visible ? 'password.hide' : 'password.show')}
            </Button>
            <Button variant={ButtonVariant.Secondary} onClick={suggest}>{t('password.suggest')}</Button>
          </>
        )}
      />
      <TextField
        label={t('password.repeat')}
        type={visible ? TextFieldType.Text : TextFieldType.Password}
        value={repeat}
        autoComplete={AutoComplete.NewPassword}
        onChange={value => onChange(password, value)}
        hint={mismatch ? <span className={styles.warn}>{t('password.differ')}</span> : undefined}
      />
    </>
  );
};
