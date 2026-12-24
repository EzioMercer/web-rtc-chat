import { pauseUnseenVideoChosen } from '../../../store/settings/settingsSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import styles from '../SettingsDialog/SettingsDialog.module.css';
import { useT } from '../../../hooks/useT.ts';

// Whether a video in the browser's floating window can be told to be there (see useAway): not in older Firefox.
const KNOWS_FLOATING = 'pictureInPictureElement' in document;

// Whether their video stops coming while nobody looks at the app (see SettingsState.pauseUnseenVideo).
export const PauseVideoSection = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const pause = useAppSelector(state => state.settings.pauseUnseenVideo);

  return (
    <section className={styles.section}>
      <h3>{t('settings.pauseVideo.title')}</h3>
      <Checkbox checked={pause} onChange={value => dispatch(pauseUnseenVideoChosen(value))}>
        {t('settings.pauseVideo.pause')}
      </Checkbox>
      <p>{t('settings.pauseVideo.text')}</p>
      {!KNOWS_FLOATING && <p>{t('settings.pauseVideo.floating')}</p>}
    </section>
  );
};
