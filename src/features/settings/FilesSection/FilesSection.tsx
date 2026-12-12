import { ProtectionMode } from '../../../core/identity/types.ts';
import { skipKnownFilesChosen } from '../../../store/settings/settingsSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import styles from '../SettingsDialog/SettingsDialog.module.css';
import { useT } from '../../../hooks/useT.ts';

// Received files: whether one we have from someone else comes again (see SettingsState.skipKnownFiles). Not shown in
// Temporary mode, where files aren't kept once, so there is nothing to skip.
export const FilesSection = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const temporary = useAppSelector(state => state.app.mode === ProtectionMode.Temporary);
  const skipKnown = useAppSelector(state => state.settings.skipKnownFiles);

  if (temporary) {
    return null;
  }

  return (
    <section className={styles.section}>
      <h3>{t('settings.files.title')}</h3>
      <Checkbox checked={skipKnown} onChange={value => dispatch(skipKnownFilesChosen(value))}>
        {t('settings.files.skipKnown')}
      </Checkbox>
      <p>{t('settings.files.skipKnownText')}</p>
    </section>
  );
};
