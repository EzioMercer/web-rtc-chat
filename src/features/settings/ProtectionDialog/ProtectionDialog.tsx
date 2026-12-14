import { useState } from 'react';
import { type ProtectionChoice, ProtectionMode } from '../../../core/identity/types.ts';
import { updateProtection } from '../../../store/thunks/app/updateProtection.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { ProtectionPicker } from '../../setup/ProtectionPicker/ProtectionPicker.tsx';
import { MODE_KEYS } from '../SettingsDialog/MODE_KEYS.ts';
import styles from '../SettingsDialog/SettingsDialog.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // Back to Settings.
  onBack: () => void;
  // Settings closes too.
  onClose: () => void;
};

// How this device's identity is locked: the protection now, changing it, and locking at once.
export const ProtectionDialog = ({ onBack, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const { mode, busy, error } = useAppSelector(state => state.app);
  const [changing, setChanging] = useState(false);
  // Going temporary waits for a yes: it deletes what is saved on this device.
  const [toTemporary, setToTemporary] = useState<ProtectionChoice | null>(null);

  if (changing) {
    const switchTo = async (choice: ProtectionChoice) => {
      if (await dispatch(updateProtection(choice))) {
        setChanging(false);
      }
    };

    return (
      <>
        <Dialog title={t('settings.protection.change')} onBack={() => setChanging(false)} onClose={onClose}>
          <ProtectionPicker
            submitLabel={t('settings.protection.switch')}
            busy={busy}
            error={error}
            current={mode}
            onSubmit={(choice) => {
              if (choice.mode === ProtectionMode.Temporary && mode !== ProtectionMode.Temporary) {
                setToTemporary(choice);
              } else {
                void switchTo(choice);
              }
            }}
          />
        </Dialog>
        {toTemporary && (
          <ConfirmDialog
            title={t('settings.toTemporary.title')}
            confirmLabel={t('settings.toTemporary.confirm')}
            danger
            onConfirm={() => {
              setToTemporary(null);
              void switchTo(toTemporary);
            }}
            onCancel={() => setToTemporary(null)}
          >
            {t('settings.toTemporary.text')}
          </ConfirmDialog>
        )}
      </>
    );
  }

  return (
    <Dialog title={t('settings.protection.title')} onBack={onBack} onClose={onClose}>
      <section className={styles.section}>
        <p>{mode ? t(MODE_KEYS[mode]) : ''}</p>
        <Button variant={ButtonVariant.Secondary} onClick={() => setChanging(true)}>
          {t('settings.protection.change')}
        </Button>
        {(mode === ProtectionMode.Passkey || mode === ProtectionMode.Passphrase) && (
          <Button variant={ButtonVariant.Secondary} onClick={() => window.location.reload()}>
            {t('settings.protection.lockNow')}
          </Button>
        )}
      </section>
    </Dialog>
  );
};
