import type { ReactNode } from 'react';
import { useT } from '../../hooks/useT.ts';
import { Dialog } from '../Dialog/Dialog.tsx';
import { ErrorBoundary } from '../ErrorBoundary/ErrorBoundary.tsx';
import { PartFailed } from '../PartFailed/PartFailed.tsx';

type Props = {
  children: ReactNode;
  onClose: () => void;
};

// Around a window: when it can't be drawn or its code couldn't be downloaded, a window that says so takes its place,
// and closing it leaves everything behind it as it was.
export const WindowBoundary = ({ children, onClose }: Props) => {
  const t = useT();

  return (
    <ErrorBoundary
      fallback={(failure, retry) => (
        <Dialog title={t('failed.title')} onClose={onClose}>
          <PartFailed failure={failure} onRetry={retry} />
        </Dialog>
      )}
    >
      {children}
    </ErrorBoundary>
  );
};
