import { useT } from '../../hooks/useT.ts';
import { IconButton } from '../IconButton/IconButton.tsx';
import styles from './BackgroundBar.module.css';

type BackgroundBarProps = {
  // What is going on and how far it is.
  text: string;
  // What is going on, for screen readers: they read how far it is from the bar itself, when asked.
  label: string;
  done: number;
  total: number;
  // Stops it, if it can be.
  onCancel?: () => void;
};

// Something long going on in the background while the app is used: a line and a thin bar above the chats.
export const BackgroundBar = ({ text, label, done, total, onCancel }: BackgroundBarProps) => {
  const t = useT();
  const fraction = total > 0 ? Math.min(1, done / total) : 0;

  return (
    <div className={styles.work}>
      <div className={styles.progress}>
        <span className={styles.text}>{text}</span>
        <div
          className={styles.track}
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(fraction * 100)}
        >
          <div className={styles.bar} style={{ width: `${fraction * 100}%` }} />
        </div>
      </div>
      {onCancel && <IconButton icon="close" label={t('common.cancel')} onClick={onCancel} />}
    </div>
  );
};
