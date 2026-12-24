import type { ReactNode } from 'react';
import { type Failure, FailureKind } from '../../core/failure/types.ts';
import { cx } from '../../utils/cx.ts';
import { useT } from '../../hooks/useT.ts';
import { FailureHelp } from '../FailureHelp/FailureHelp.tsx';
import styles from './PartFailed.module.css';

type Props = {
  failure: Failure;
  onRetry: () => void;
  className?: string;
  // What must stay in reach although the part is gone (a call's Hang up).
  children?: ReactNode;
};

// In the place of a part of the app that couldn't be shown (see PartBoundary): the rest works on around it.
export const PartFailed = ({ failure, onRetry, className, children }: Props) => {
  const t = useT();

  return (
    <div className={cx(styles.failed, className)}>
      <p className={styles.text} role="alert">
        {t(failure.kind === FailureKind.MissingFile ? 'failed.missing' : 'failed.part')}
      </p>
      {children}
      <FailureHelp failure={failure} onRetry={onRetry} />
    </div>
  );
};
