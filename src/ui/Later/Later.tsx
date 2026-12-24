import { useEffect, useState, type ReactNode } from 'react';
import type { OnDemand } from '../../core/loading/onDemand.ts';

type Props<T> = {
  file: OnDemand<T>;
  // Shown until the file is here; nothing if left out.
  wait?: ReactNode;
  children: (contents: T) => ReactNode;
};

// Shows something from a file of the app that isn't part of its first download: at once when the file is here already
// (it usually is), else as soon as it comes. If it can't be had, the boundary around it says so (PartBoundary,
// WindowBoundary), and its Try again asks for the file anew.
export const Later = <T extends object>({ file, wait = null, children }: Props<T>) => {
  const [contents, setContents] = useState(() => file.loaded());
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (contents !== null) {
      return undefined;
    }

    let gone = false;

    file.load().then(
      loaded => !gone && setContents(() => loaded),
      (err: unknown) => !gone && setError(err),
    );

    return () => {
      gone = true;
    };
  }, [file, contents]);

  if (error) {
    throw error;
  }

  return contents === null ? wait : children(contents);
};
