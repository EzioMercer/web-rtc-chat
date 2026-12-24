import { useEffect, useState } from 'react';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { LegalDialog } from '../LegalDialog/LegalDialog.tsx';
import type { ProfileDialog } from '../ProfileDialog/ProfileDialog.tsx';
import { loadProfileDialog } from '../ProfileDialog/loadProfileDialog.ts';
import { SettingsLink } from '../SettingsLink/SettingsLink.tsx';
import { PrivacyDialog } from '../PrivacyDialog/PrivacyDialog.tsx';
import { ProtectionDialog } from '../ProtectionDialog/ProtectionDialog.tsx';
import { ChatsDialog } from '../ChatsDialog/ChatsDialog.tsx';
import { CallsDialog } from '../CallsDialog/CallsDialog.tsx';
import { ConnectionsDialog } from '../ConnectionsDialog/ConnectionsDialog.tsx';
import { MODE_KEYS } from './MODE_KEYS.ts';
import styles from './SettingsDialog.module.css';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { LanguageDialog } from '../../language/LanguageDialog/LanguageDialog.tsx';
import { FormatsDialog } from '../FormatsDialog/FormatsDialog.tsx';
import { THEME_KEYS } from '../AppearanceDialog/THEME_KEYS.ts';
import { AppearanceDialog } from '../AppearanceDialog/AppearanceDialog.tsx';
import { MapsDialog } from '../MapsDialog/MapsDialog.tsx';
import { MapChoice } from '../../../core/settings/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { languageName } from '../../../core/i18n/languageName.ts';
import { useT } from '../../../hooks/useT.ts';
import { now } from '../../../core/time/now.ts';

type Props = {
  onClose: () => void;
};

// The window open in place of Settings' list, each with ← back to it.
enum Page {
  List,
  Privacy,
  Appearance,
  Language,
  Formats,
  Maps,
  Protection,
  Chats,
  Calls,
  Connections,
  Legal,
}

// Settings: rows in groups, each opening its own window.
export const SettingsDialog = ({ onClose }: Props) => {
  const t = useT();
  const { mode, language } = useAppSelector(state => state.app);
  const map = useAppSelector(state => state.settings.map);
  const theme = useAppSelector(state => state.theme.theme);
  const [page, setPage] = useState(Page.List);
  // The Profile info window, once its code is loaded and it is open.
  const [Profile, setProfile] = useState<typeof ProfileDialog | null>(null);
  const [profileError, setProfileError] = useState(false);
  const format = useFormat();
  // The Formats row's sample: when Settings opened.
  const [moment] = useState(now);

  // Loaded now, so tapping Profile info opens it at once.
  useEffect(() => {
    loadProfileDialog().catch(() => undefined);
  }, []);

  if (Profile) {
    return <Profile onBack={() => setProfile(null)} onClose={onClose} />;
  }

  const back = () => setPage(Page.List);

  switch (page) {
    case Page.Privacy:
      return <PrivacyDialog onBack={back} onClose={onClose} />;
    case Page.Appearance:
      return <AppearanceDialog onBack={back} onClose={onClose} />;
    case Page.Language:
      return <LanguageDialog onBack={back} onClose={onClose} />;
    case Page.Formats:
      return <FormatsDialog onBack={back} onClose={onClose} />;
    case Page.Maps:
      return <MapsDialog onBack={back} onClose={onClose} />;
    case Page.Protection:
      return <ProtectionDialog onBack={back} onClose={onClose} />;
    case Page.Chats:
      return <ChatsDialog onBack={back} onClose={onClose} />;
    case Page.Calls:
      return <CallsDialog onBack={back} onClose={onClose} />;
    case Page.Connections:
      return <ConnectionsDialog onBack={back} onClose={onClose} />;
    case Page.Legal:
      return <LegalDialog onBack={back} onClose={onClose} />;
    case Page.List:
      break;
  }

  // Settings stays until the window's code is there (it usually is already).
  const openProfile = async () => {
    try {
      const module = await loadProfileDialog();

      setProfileError(false);
      setProfile(() => module.ProfileDialog);
    } catch {
      setProfileError(true);
    }
  };

  return (
    <Dialog title={t('settings.title')} onClose={onClose}>
      <div className={styles.group}>
        <SettingsLink title={t('profile.title')} onOpen={() => void openProfile()} />
        {profileError && <p className={styles.loadError}>{t('settings.profileLoadError')}</p>}
        <SettingsLink title={t('privacy.title')} onOpen={() => setPage(Page.Privacy)} />
        <SettingsLink
          title={t('settings.protection.title')}
          value={mode ? t(MODE_KEYS[mode]) : undefined}
          onOpen={() => setPage(Page.Protection)}
        />
      </div>
      <div className={styles.group}>
        <SettingsLink title={t('storage.title')} onOpen={() => setPage(Page.Chats)} />
        <SettingsLink title={t('settings.calls.title')} onOpen={() => setPage(Page.Calls)} />
        <SettingsLink title={t('settings.connections.title')} onOpen={() => setPage(Page.Connections)} />
      </div>
      <div className={styles.group}>
        <SettingsLink
          title={t('appearance.title')}
          value={t(THEME_KEYS[theme])}
          onOpen={() => setPage(Page.Appearance)}
        />
        <SettingsLink
          title={t('language.label')}
          value={languageName(language)}
          onOpen={() => setPage(Page.Language)}
        />
        <SettingsLink
          title={t('formats.title')}
          value={`${format.date(moment, false)} · ${format.time(moment)}`}
          onOpen={() => setPage(Page.Formats)}
        />
        <SettingsLink
          title={t('maps.title')}
          value={t(map === MapChoice.Real ? 'maps.realShort' : 'maps.drawnShort')}
          onOpen={() => setPage(Page.Maps)}
        />
      </div>
      <div className={styles.group}>
        <SettingsLink title={t('settings.legal.title')} onOpen={() => setPage(Page.Legal)} />
      </div>
    </Dialog>
  );
};
