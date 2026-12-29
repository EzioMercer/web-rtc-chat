import { Permission } from '../../../core/privacy/types.ts';
import { PROFILE_PARTS } from '../../../core/profile/config.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { FilesSection } from '../FilesSection/FilesSection.tsx';
import { PermissionRows } from './PermissionRows.tsx';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // Back to Settings.
  onBack: () => void;
  // Settings closes too.
  onClose: () => void;
};

const ABOUT_MESSAGES = [Permission.ReadMarks, Permission.DeleteOurs];

// What our contacts learn about us and may do here: who sees each part of our profile, who is told what we have read,
// who may delete our messages, and whether a file we have is asked for again.
export const PrivacyDialog = ({ onBack, onClose }: Props) => {
  const t = useT();

  return (
    <Dialog title={t('privacy.title')} onBack={onBack} onClose={onClose}>
      <PermissionRows title={t('profile.title')} permissions={PROFILE_PARTS} note={t('privacy.note')} />
      <PermissionRows title={t('chat.messages')} permissions={ABOUT_MESSAGES} />
      <FilesSection />
    </Dialog>
  );
};
