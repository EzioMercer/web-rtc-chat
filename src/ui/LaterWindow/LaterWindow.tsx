import type { ReactNode } from 'react';
import type { OnDemand } from '../../core/loading/onDemand.ts';
import { Later } from '../Later/Later.tsx';
import { WindowBoundary } from '../WindowBoundary/WindowBoundary.tsx';
import { WindowComing } from './WindowComing.tsx';

type Props<T> = {
  file: OnDemand<T>;
  onClose: () => void;
  children: (contents: T) => ReactNode;
};

// A window from a file that isn't part of the app's first download (see Later), in a boundary of its own.
export const LaterWindow = <T extends object>({ file, onClose, children }: Props<T>) => (
  <WindowBoundary onClose={onClose}>
    <Later file={file} wait={<WindowComing onClose={onClose} />}>{children}</Later>
  </WindowBoundary>
);
