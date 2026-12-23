import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { FilesSection } from '../FilesSection/FilesSection.tsx';
import { SeenSection } from '../SeenSection/SeenSection.tsx';
import { ProfilePrivacy } from './ProfilePrivacy.tsx';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // Back to Settings.
  onBack: () => void;
  // Settings closes too.
  onClose: () => void;
};

// What our contacts learn about us: who sees each part of our profile, whether they are told what we
// have read, and whether a file we have is asked for again.
export const PrivacyDialog = ({ onBack, onClose }: Props) => {
  const t = useT();

  return (
    <Dialog title={t('privacy.title')} onBack={onBack} onClose={onClose}>
      <ProfilePrivacy />
      <SeenSection />
      <FilesSection />
    </Dialog>
  );
};
