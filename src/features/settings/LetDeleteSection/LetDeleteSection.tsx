import { setLetDelete } from '../../../store/thunks/chat/setLetDelete.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import styles from '../SettingsDialog/SettingsDialog.module.css';
import { useT } from '../../../hooks/useT.ts';

// Whether contacts may delete our messages from this device too (see SettingsState.letDelete).
export const LetDeleteSection = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const letDelete = useAppSelector(state => state.settings.letDelete);

  return (
    <section className={styles.section}>
      <h3>{t('settings.letDelete.title')}</h3>
      <Checkbox checked={letDelete} onChange={value => dispatch(setLetDelete(value))}>
        {t('settings.letDelete.let')}
      </Checkbox>
      <p>{t('settings.letDelete.text')}</p>
    </section>
  );
};
