import { useState } from 'react';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { HideSection } from '../HideSection/HideSection.tsx';
import { InfoSection } from '../InfoSection/InfoSection.tsx';
import { PictureSection } from '../PictureSection/PictureSection.tsx';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // Back to Settings.
  onBack: () => void;
  // Settings closes too.
  onClose: () => void;
};

// What our contacts see of us: the picture, the name, the mood, the phone number, the description and the birthday,
// and which of them are hidden from them. Loaded only when opened: the phone number's checks and the flags are big.
export const ProfileDialog = ({ onBack, onClose }: Props) => {
  // Our picture is being made or sent.
  const [busy, setBusy] = useState(false);
  const t = useT();

  return (
    <Dialog title={t('profile.title')} onBack={onBack} onClose={onClose}>
      <PictureSection busy={busy} onBusy={setBusy} />
      <InfoSection busy={busy} />
      <HideSection />
      <section className={settingsStyles.section}>
        <p>{t('profile.note')}</p>
      </section>
    </Dialog>
  );
};
