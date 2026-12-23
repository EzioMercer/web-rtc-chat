import { tellSeenChosen } from '../../../store/settings/settingsSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import styles from '../SettingsDialog/SettingsDialog.module.css';
import { useT } from '../../../hooks/useT.ts';

// Whether contacts are told which of their messages we have seen (see SettingsState.tellSeen).
export const SeenSection = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const tellSeen = useAppSelector(state => state.settings.tellSeen);

  return (
    <section className={styles.section}>
      <h3>{t('settings.seen.title')}</h3>
      <Checkbox checked={tellSeen} onChange={value => dispatch(tellSeenChosen(value))}>
        {t('settings.seen.tell')}
      </Checkbox>
      <p>{t('settings.seen.text')}</p>
    </section>
  );
};
