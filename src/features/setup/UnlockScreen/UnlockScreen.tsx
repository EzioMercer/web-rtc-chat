import { useEffect, useRef, useState, type FormEvent } from 'react';
import { resetApp } from '../../../store/thunks/app/resetApp.ts';
import { unlockApp } from '../../../store/thunks/app/unlockApp.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import styles from './UnlockScreen.module.css';
import { ProtectionMode } from '../../../core/identity/types.ts';
import { ButtonType } from '../../../ui/Button/ButtonType.ts';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { TextFieldType } from '../../../ui/TextField/TextFieldType.ts';
import { useT } from '../../../hooks/useT.ts';
import { ErrorText } from '../../../ui/ErrorText/ErrorText.tsx';
import { AutoComplete } from '../../../ui/TextField/AutoComplete.ts';

export const UnlockScreen = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const { busy, error, lockedMode } = useAppSelector(state => state.app);
  const [passphrase, setPassphrase] = useState('');
  const [resetting, setResetting] = useState(false);
  const asked = useRef(false);

  // A passkey is asked for as soon as the app opens, like other apps do, once the tab is in front (a prompt can't
  // show in a background tab). Some browsers (Safari) only allow it after a tap: then the button does it.
  useEffect(() => {
    if (lockedMode !== ProtectionMode.Passkey) {
      return;
    }

    const ask = () => {
      if (!asked.current && document.visibilityState === 'visible' && document.hasFocus()) {
        asked.current = true;
        void dispatch(unlockApp(undefined, true));
      }
    };

    ask();
    document.addEventListener('visibilitychange', ask);
    window.addEventListener('focus', ask);

    return () => {
      document.removeEventListener('visibilitychange', ask);
      window.removeEventListener('focus', ask);
    };
  }, [dispatch, lockedMode]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void dispatch(unlockApp(lockedMode === ProtectionMode.Passphrase ? passphrase : undefined));
  };

  return (
    <main>
      <form className={styles.screen} onSubmit={submit}>
        <span className={styles.icon}><Icon name="lock" size={32} /></span>
        <h1 className={styles.title}>{t('unlock.title')}</h1>
        {lockedMode === ProtectionMode.Passphrase && (
          <TextField
            label={t('unlock.passphrase')}
            type={TextFieldType.Password}
            value={passphrase}
            autoFocus
            autoComplete={AutoComplete.CurrentPassword}
            error={error && t(error)}
            onChange={setPassphrase}
          />
        )}
        {error && lockedMode !== ProtectionMode.Passphrase && <ErrorText>{t(error)}</ErrorText>}
        <Button
          type={ButtonType.Submit}
          wide
          disabled={busy || (lockedMode === ProtectionMode.Passphrase && !passphrase)}
        >
          {busy
            ? t('unlock.unlocking')
            : t(lockedMode === ProtectionMode.Passkey ? 'unlock.withPasskey' : 'unlock.unlock')}
        </Button>
        <Button variant={ButtonVariant.Ghost} onClick={() => setResetting(true)}>
          {t('unlock.startOver')}
        </Button>
        {resetting && (
          <ConfirmDialog
            title={t('unlock.startOver.title')}
            confirmLabel={t('unlock.startOver.confirm')}
            danger
            onConfirm={() => void resetApp()}
            onCancel={() => setResetting(false)}
          >
            {t('unlock.startOver.text')}
          </ConfirmDialog>
        )}
      </form>
    </main>
  );
};
