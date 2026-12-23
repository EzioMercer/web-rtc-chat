import { CANCEL_PX } from '../useRecording.ts';
import { useElapsed } from '../../../hooks/useElapsed.ts';
import type { Recorder } from '../../../core/media/startRecorder.ts';
import { cx } from '../../../utils/cx.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import styles from './RecordingBar.module.css';
import { RecordPhase } from '../RecordPhase.ts';
import { useT } from '../../../hooks/useT.ts';
import { useRtl } from '../../../hooks/useRtl.ts';
import { useFormat } from '../../../hooks/useFormat.ts';

type Props = {
  phase: RecordPhase;
  recorder: Recorder | null;
  // How far the finger slid towards the start of the line (see useRecording).
  slideX: number;
  onCancel: () => void;
};

// Covers the message field while recording: the time so far, and how to cancel.
export const RecordingBar = ({ phase, recorder, slideX, onCancel }: Props) => {
  const t = useT();
  const format = useFormat();
  const rtl = useRtl();
  const elapsed = useElapsed(recorder?.startedAt ?? null);
  const locked = phase === RecordPhase.Locked;

  return (
    <div className={styles.bar}>
      {locked && <IconButton icon="trash" label={t('record.delete')} onClick={onCancel} />}
      <span className={cx(styles.dot, recorder && styles.live)} aria-hidden="true" />
      <span className={styles.time} role="timer" aria-label={t('record.time')}>{format.duration(elapsed)}</span>
      {!locked && (
        <span
          className={styles.slide}
          style={{ transform: `translateX(${rtl ? slideX : -slideX}px)`, opacity: 1 - slideX / CANCEL_PX }}
        >
          <Icon name="chevronLeft" size={16} />
          {t('record.slide')}
        </span>
      )}
    </div>
  );
};
