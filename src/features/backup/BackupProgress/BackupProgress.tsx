import { useLayoutEffect, useRef } from 'react';
import { useElapsed } from '../../../hooks/useElapsed.ts';
import { backupRun } from '../../../store/thunks/backup/backupRun.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { formatWait } from '../../../utils/formatWait.ts';
import styles from './BackupProgress.module.css';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';

// Wait this long before guessing the time left: the first moments (the password's key) say nothing about speed.
const GUESS_AFTER_MS = 2000;

// Covers the whole app while the text of a backup is restored (or the saved data moves): nothing else can be done
// meanwhile, and the app is offline. A modal <dialog> like ui/Dialog, opened after the Import window, so it
// lies on top of it; only its Cancel button stops the backup.
export const BackupProgress = () => {
  const t = useT();
  const cover = useAppSelector(state => state.backup.cover);
  const elapsed = useElapsed(cover?.startedAt ?? null);
  const running = cover !== null;
  const ref = useRef<HTMLDialogElement>(null);
  // True while it should stay open: the close event our own close() sends at the end mustn't open it again.
  const shown = useRef(false);

  useLayoutEffect(() => {
    const dialog = ref.current;

    if (!running || !dialog) {
      return undefined;
    }

    dialog.showModal();
    // The window, not its Cancel button: Enter or Space pressed out of habit mustn't stop the backup.
    dialog.focus();
    shown.current = true;

    return () => {
      shown.current = false;
      dialog.close();
    };
  }, [running]);

  if (!cover) {
    return null;
  }

  const { title, note, done, total } = cover;
  const fraction = total ? Math.min(1, done / total) : 0;
  const left = elapsed > GUESS_AFTER_MS && fraction > 0.01 ? (elapsed / fraction) * (1 - fraction) : null;

  return (
    <dialog
      ref={ref}
      className={styles.overlay}
      role="alertdialog"
      aria-label={t(title)}
      tabIndex={-1}
      // Escape and Android's back do nothing; if the browser closes it anyway (a second one without a tap between),
      // it opens again while the backup runs.
      onCancel={e => e.preventDefault()}
      onClose={(e) => {
        if (shown.current && !e.currentTarget.open) {
          e.currentTarget.showModal();
        }
      }}
    >
      <div className={styles.card}>
        <h2 className={styles.title}>{t(title)}</h2>
        <div
          className={styles.track}
          role="progressbar"
          aria-label={t(title)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(fraction * 100)}
        >
          <div className={styles.bar} style={{ width: `${fraction * 100}%` }} />
        </div>
        <p className={styles.status}>
          {`${Math.round(fraction * 100)}%`}
          {left !== null && ` · ${t('progress.left', { time: formatWait(left) })}`}
        </p>
        <p className={styles.note}>{t(note)}</p>
        <Button variant={ButtonVariant.Secondary} onClick={backupRun.cancel}>{t('common.cancel')}</Button>
      </div>
    </dialog>
  );
};
