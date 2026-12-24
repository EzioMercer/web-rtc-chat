import { EchoGuardSetting } from '../../../core/settings/types.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { echoGuardChosen } from '../../../store/settings/settingsSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { PauseVideoSection } from '../PauseVideoSection/PauseVideoSection.tsx';
import styles from '../SettingsDialog/SettingsDialog.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // Back to Settings.
  onBack: () => void;
  // Settings closes too.
  onClose: () => void;
};

const ECHO_GUARD_OPTIONS: { value: EchoGuardSetting; key: PlainKey }[] = [
  { value: EchoGuardSetting.Auto, key: 'settings.echoGuard.auto' },
  { value: EchoGuardSetting.On, key: 'settings.echoGuard.on' },
  { value: EchoGuardSetting.Off, key: 'settings.echoGuard.off' },
];

// How calls behave on this device: the echo guard, and their video while we don't look.
export const CallsDialog = ({ onBack, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const echoGuard = useAppSelector(state => state.settings.echoGuard);

  return (
    <Dialog title={t('settings.calls.title')} onBack={onBack} onClose={onClose}>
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
      <PauseVideoSection />
    </Dialog>
  );
};
