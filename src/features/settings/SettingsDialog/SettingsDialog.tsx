import { useEffect, useState } from 'react';
import { relayStatus } from '../../../core/nostr/relayStatus.ts';
import { updateProtection } from '../../../store/thunks/app/updateProtection.ts';
import { resetApp } from '../../../store/thunks/app/resetApp.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { echoGuardChosen } from '../../../store/settings/settingsSlice.ts';
import { EchoGuardSetting } from '../../../core/settings/types.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { ExportDialog } from '../../backup/ExportDialog/ExportDialog.tsx';
import { ImportDialog } from '../../backup/ImportDialog/ImportDialog.tsx';
import { LegalDialog } from '../LegalDialog/LegalDialog.tsx';
import type { ProfileDialog } from '../ProfileDialog/ProfileDialog.tsx';
import { loadProfileDialog } from '../ProfileDialog/loadProfileDialog.ts';
import { SettingsLink } from '../SettingsLink/SettingsLink.tsx';
import { StorageSection } from '../StorageSection/StorageSection.tsx';
import { FilesSection } from '../FilesSection/FilesSection.tsx';
import { ProtectionPicker } from '../../setup/ProtectionPicker/ProtectionPicker.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { MODE_KEYS } from './MODE_KEYS.ts';
import styles from './SettingsDialog.module.css';
import { type ProtectionChoice, ProtectionMode } from '../../../core/identity/types.ts';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { LanguageDialog } from '../../../ui/LanguageDialog/LanguageDialog.tsx';
import { FormatsDialog } from '../FormatsDialog/FormatsDialog.tsx';
import { MapsDialog } from '../MapsDialog/MapsDialog.tsx';
import { MapChoice } from '../../../core/settings/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { languageName } from '../../../core/i18n/languageName.ts';
import { useT } from '../../../hooks/useT.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { now } from '../../../core/time/now.ts';

type Props = {
  onClose: () => void;
};

const ECHO_GUARD_OPTIONS: { value: EchoGuardSetting; key: PlainKey }[] = [
  { value: EchoGuardSetting.Auto, key: 'settings.echoGuard.auto' },
  { value: EchoGuardSetting.On, key: 'settings.echoGuard.on' },
  { value: EchoGuardSetting.Off, key: 'settings.echoGuard.off' },
];

export const SettingsDialog = ({ onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const { mode, busy, error, language } = useAppSelector(state => state.app);
  const echoGuard = useAppSelector(state => state.settings.echoGuard);
  const map = useAppSelector(state => state.settings.map);
  const [changing, setChanging] = useState(false);
  const [legal, setLegal] = useState(false);
  // The Profile info window, once its code is loaded and it is open.
  const [Profile, setProfile] = useState<typeof ProfileDialog | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [choosingLanguage, setChoosingLanguage] = useState(false);
  const [choosingFormats, setChoosingFormats] = useState(false);
  const [choosingMap, setChoosingMap] = useState(false);
  const format = useFormat();
  // The Formats row's sample: when Settings opened.
  const [moment] = useState(now);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  // Going temporary waits for a yes: it deletes what is saved on this device.
  const [toTemporary, setToTemporary] = useState<ProtectionChoice | null>(null);
  const [resetting, setResetting] = useState(false);
  const [relays, setRelays] = useState(relayStatus);

  // Loaded now, so tapping Profile info opens it at once.
  useEffect(() => {
    loadProfileDialog().catch(() => undefined);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setRelays(relayStatus()), 2000);

    return () => window.clearInterval(timer);
  }, []);

  if (Profile) {
    return <Profile onBack={() => setProfile(null)} onClose={onClose} />;
  }

  if (choosingLanguage) {
    return <LanguageDialog onBack={() => setChoosingLanguage(false)} onClose={onClose} />;
  }

  if (choosingFormats) {
    return <FormatsDialog onBack={() => setChoosingFormats(false)} onClose={onClose} />;
  }

  if (choosingMap) {
    return <MapsDialog onBack={() => setChoosingMap(false)} onClose={onClose} />;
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

  if (legal) {
    return <LegalDialog onBack={() => setLegal(false)} onClose={onClose} />;
  }

  if (exporting) {
    return <ExportDialog onBack={() => setExporting(false)} onClose={onClose} />;
  }

  if (importing) {
    return <ImportDialog fresh={false} onBack={() => setImporting(false)} onClose={onClose} />;
  }

  if (resetting) {
    return (
      <ConfirmDialog
        title={t('settings.deleteAll.title')}
        confirmLabel={t('settings.deleteAll.confirm')}
        danger
        onConfirm={() => void resetApp()}
        onCancel={() => setResetting(false)}
      >
        {t('settings.deleteAll.text')}
      </ConfirmDialog>
    );
  }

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
    <Dialog title={t('settings.title')} onClose={onClose}>
      <SettingsLink title={t('profile.title')} onOpen={() => void openProfile()} />
      {profileError && <p className={styles.loadError}>{t('settings.profileLoadError')}</p>}
      <SettingsLink
        title={t('language.label')}
        value={languageName(language)}
        onOpen={() => setChoosingLanguage(true)}
      />
      <SettingsLink
        title={t('formats.title')}
        value={`${format.date(moment, false)} · ${format.time(moment)}`}
        onOpen={() => setChoosingFormats(true)}
      />
      <SettingsLink
        title={t('maps.title')}
        value={t(map === MapChoice.Real ? 'maps.realShort' : 'maps.drawnShort')}
        onOpen={() => setChoosingMap(true)}
      />

      <section className={styles.section}>
        <h3>{t('settings.protection.title')}</h3>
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

      <StorageSection onExport={() => setExporting(true)} onImport={() => setImporting(true)} />

      <FilesSection />

      <section className={styles.section}>
        <div className={styles.titleRow}>
          <h3 id="echo-guard-title">{t('settings.echoGuard.title')}</h3>
          <SegmentedControl
            labelledBy="echo-guard-title"
            options={ECHO_GUARD_OPTIONS.map(option => ({ value: option.value, label: t(option.key) }))}
            value={echoGuard}
            onChange={value => dispatch(echoGuardChosen(value))}
          />
        </div>
        <p>{t('settings.echoGuard.text')}</p>
      </section>

      <section className={styles.section}>
        <h3>{t('settings.relays.title')}</h3>
        <p>
          {relays.connected
            ? t('settings.relays.connected', { connected: relays.connected, count: relays.total })
            : t('settings.relays.none')}
        </p>
      </section>

      <section className={styles.section}>
        <h3>{t('settings.manual.title')}</h3>
        <p>{t('settings.manual.text')}</p>
        <Button
          variant={ButtonVariant.Secondary}
          onClick={() => {
            dispatch(selectConversation(MANUAL_KEY));
            onClose();
          }}
        >
          {t('settings.manual.button')}
        </Button>
      </section>

      <section className={styles.section}>
        <h3>{t('settings.legal.title')}</h3>
        <p>{t('settings.legal.text')}</p>
        <Button variant={ButtonVariant.Secondary} onClick={() => setLegal(true)}>{t('settings.legal.button')}</Button>
      </section>

      <section className={styles.section}>
        <h3>{t('settings.device.title')}</h3>
        <Button variant={ButtonVariant.Danger} onClick={() => setResetting(true)}>
          {t('settings.device.delete')}
        </Button>
      </section>
    </Dialog>
  );
};
