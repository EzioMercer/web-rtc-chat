import { type Failure, FailureKind } from '../../../core/failure/types.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { FailureHelp } from '../../../ui/FailureHelp/FailureHelp.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './FailedScreen.module.css';

type Props = {
  failure: Failure;
  // The app had started: something on the screen couldn't be drawn, and drawing it again keeps the calls, connections
  // and words being written.
  onRetry?: () => void;
};

const WHAT: Record<FailureKind, PlainKey> = {
  [FailureKind.Storage]: 'failed.storage',
  [FailureKind.MissingFile]: 'failed.missing',
  [FailureKind.Slow]: 'failed.slow',
  [FailureKind.Other]: 'failed.other',
};

// Instead of a blank page: the app couldn't start, or couldn't be drawn at all. What happened, in plain words, and
// what to do.
export const FailedScreen = ({ failure, onRetry }: Props) => {
  const t = useT();
  const slow = failure.kind === FailureKind.Slow;

  return (
    <main className={styles.screen}>
      {!slow && <span className={styles.icon}><Icon name="warning" size={32} /></span>}
      <h1 className={styles.title}>{t(slow ? 'failed.slowTitle' : onRetry ? 'failed.title' : 'failed.startTitle')}</h1>
      <p className={styles.text} role="alert">{t(WHAT[failure.kind])}</p>
      <FailureHelp failure={failure} onRetry={onRetry} />
    </main>
  );
};
