import { useState } from 'react';
import { resetApp } from '../../../store/thunks/app/resetApp.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { ExportDialog } from '../../backup/ExportDialog/ExportDialog.tsx';
import { ImportDialog } from '../../backup/ImportDialog/ImportDialog.tsx';
import { StorageSection } from '../StorageSection/StorageSection.tsx';
import styles from '../SettingsDialog/SettingsDialog.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // Back to Settings.
  onBack: () => void;
  // Settings closes too.
  onClose: () => void;
};

// What this device keeps: where the chats are, backups, and deleting it all.
export const ChatsDialog = ({ onBack, onClose }: Props) => {
  const t = useT();
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [resetting, setResetting] = useState(false);

  if (exporting) {
    return <ExportDialog onBack={() => setExporting(false)} onClose={onClose} />;
  }

  if (importing) {
    return <ImportDialog fresh={false} onBack={() => setImporting(false)} onClose={onClose} />;
  }

  return (
    <>
      <Dialog title={t('storage.title')} onBack={onBack} onClose={onClose}>
        <StorageSection onExport={() => setExporting(true)} onImport={() => setImporting(true)} />
        <section className={styles.section}>
          <h3>{t('settings.device.title')}</h3>
          <Button variant={ButtonVariant.Danger} onClick={() => setResetting(true)}>
            {t('settings.device.delete')}
          </Button>
        </section>
      </Dialog>
      {resetting && (
        <ConfirmDialog
          title={t('settings.deleteAll.title')}
          confirmLabel={t('settings.deleteAll.confirm')}
          danger
          onConfirm={() => void resetApp()}
          onCancel={() => setResetting(false)}
        >
          {t('settings.deleteAll.text')}
        </ConfirmDialog>
      )}
    </>
  );
};
