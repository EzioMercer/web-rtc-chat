import type { ReactNode } from 'react';
import { ErrorBoundary } from '../ErrorBoundary/ErrorBoundary.tsx';
import { PartFailed } from '../PartFailed/PartFailed.tsx';

type Props = {
  children: ReactNode;
  // What is shown in it: once this changes (another chat), it is drawn again by itself.
  of?: unknown;
  className?: string;
  // What must stay in reach when the part is gone.
  keep?: ReactNode;
};

// Around a part of the app that the rest can do without: an error while drawing it, or a file of it that couldn't be
// downloaded, takes only its place.
export const PartBoundary = ({ children, of, className, keep }: Props) => (
  <ErrorBoundary
    of={of}
    fallback={(failure, retry) => (
      <PartFailed failure={failure} onRetry={retry} className={className}>{keep}</PartFailed>
    )}
  >
    {children}
  </ErrorBoundary>
);
