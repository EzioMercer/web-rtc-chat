import { reloadApp } from '../../core/update/reloadApp.ts';
import type { Failure } from '../../core/failure/types.ts';
import { ProtectionMode } from '../../core/identity/types.ts';
import { CallStatus } from '../../store/call/types.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { useT } from '../../hooks/useT.ts';
import { Button } from '../Button/Button.tsx';
import { ButtonVariant } from '../Button/ButtonVariant.ts';
import { CopyButton } from '../CopyButton/CopyButton.tsx';
import { ADVICE } from './ADVICE.ts';
import styles from './FailureHelp.module.css';

type Props = {
  failure: Failure;
  // Draws what failed again, keeping everything else as it is. Left out where only a reload can help.
  onRetry?: () => void;
};

// What to do about a failure: what to try, the buttons (and what a reload would cost now), and the details for a bug
// report, shown before they are copied.
export const FailureHelp = ({ failure, onRetry }: Props) => {
  const t = useT();
  const temporary = useAppSelector(state => state.app.mode === ProtectionMode.Temporary);
  const inCall = useAppSelector(state => state.call.status !== CallStatus.Idle);
  const writing = useAppSelector(state => Object.values(state.ui.drafts).some(Boolean));
  const advice = ADVICE[failure.kind];

  return (
    <>
      {advice.length > 0 && (
        <ul className={styles.advice}>
          {advice.map(key => <li key={key}>{t(key)}</li>)}
        </ul>
      )}
      {temporary && <p className={styles.text}>{t('update.temporary')}</p>}
      {!temporary && (inCall || writing) && <p className={styles.text}>{t('failed.reloadLoses')}</p>}
      <div className={styles.buttons}>
        {onRetry && <Button onClick={onRetry}>{t('connect.tryAgain')}</Button>}
        <Button variant={onRetry ? ButtonVariant.Secondary : ButtonVariant.Primary} onClick={reloadApp}>
          {t('update.reload')}
        </Button>
      </div>
      <details className={styles.details}>
        <summary>{t('failed.details')}</summary>
        <div className={styles.report}>
          <p className={styles.text}>{t('failed.detailsText')}</p>
          <pre dir="ltr">{failure.report}</pre>
          <CopyButton text={failure.report} />
        </div>
      </details>
    </>
  );
};
