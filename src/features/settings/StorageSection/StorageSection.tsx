import { useEffect, useState } from 'react';
import { isStoragePersistent } from '../../../core/storage/isStoragePersistent.ts';
import { storageUsage } from '../../../core/storage/storageUsage.ts';
import { ProtectionMode } from '../../../core/identity/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { isIosBrowser } from '../../../utils/isIosBrowser.ts';
import { MissingFiles } from '../../backup/MissingFiles/MissingFiles.tsx';
import styles from '../SettingsDialog/SettingsDialog.module.css';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  onExport: () => void;
  onImport: () => void;
};

// Where the chats are kept, how safe that is from the browser cleaning up, and backups: one at a time is made or
// restored.
export const StorageSection = ({ onExport, onImport }: Props) => {
  const t = useT();
  const temporary = useAppSelector(state => state.app.mode === ProtectionMode.Temporary);
  const working = useAppSelector(state => state.backup.job !== null);
  const [used, setUsed] = useState<number | null>(null);
  const [persistent, setPersistent] = useState(false);

  useEffect(() => {
    void storageUsage().then(usage => setUsed(usage?.used ?? null));
    void isStoragePersistent().then(setPersistent);
  }, []);

  const saved = () => {
    if (temporary) {
      return t('storage.temporary');
    }

    // The browser counts everything the app keeps (keys, contacts, settings, its own overhead), not only chats.
    if (used === null) {
      return t(persistent ? 'storage.persistent' : 'storage.notPersistent');
    }

    return t(persistent ? 'storage.persistentSize' : 'storage.notPersistentSize', { size: { bytes: used } });
  };

  return (
    <section className={styles.section}>
      <p>{saved()}</p>
      {!temporary && isIosBrowser() && (
        <p className={styles.warn}>{t('storage.ios')}</p>
      )}
      <p>{t('storage.backupText')}</p>
      <MissingFiles />
      <div className={styles.buttons}>
        <Button variant={ButtonVariant.Secondary} disabled={working} onClick={onExport}>{t('storage.backUp')}</Button>
        <Button variant={ButtonVariant.Secondary} disabled={working} onClick={onImport}>{t('storage.restore')}</Button>
      </div>
      {working && <p>{t('backup.busy')}</p>}
    </section>
  );
};
