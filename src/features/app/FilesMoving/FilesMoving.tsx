import { useT } from '../../../hooks/useT.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import styles from './FilesMoving.module.css';

// Saved files being copied to faster storage in the background (see moveSavedFiles): a line and a thin bar above the
// chats. Every file opens meanwhile.
export const FilesMoving = () => {
  const t = useT();
  const moving = useAppSelector(state => state.app.filesMoving);

  if (!moving) {
    return null;
  }

  const fraction = moving.total > 0 ? Math.min(1, moving.done / moving.total) : 0;

  return (
    <div className={styles.moving} role="status">
      <span className={styles.text}>
        {t('storage.movingFiles', { done: { bytes: moving.done }, total: { bytes: moving.total } })}
      </span>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={t('storage.movingFilesBar')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fraction * 100)}
      >
        <div className={styles.bar} style={{ width: `${fraction * 100}%` }} />
      </div>
    </div>
  );
};
