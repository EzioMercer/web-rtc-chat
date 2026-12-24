import { useEffect, useState } from 'react';
import { failureReport } from '../../../core/failure/failureReport.ts';
import { FailureKind } from '../../../core/failure/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { FailedScreen } from '../FailedScreen/FailedScreen.tsx';

// A start takes a second or two at most. After this long (ms) the empty page says so: a language still downloading
// on a very slow network, or a browser's storage that never answers.
const SLOW_MS = 20_000;

const SLOW = { kind: FailureKind.Slow, report: failureReport(new Error('The start takes long')) };

// While the app starts: nothing, as it is over in a moment. When it isn't, a page that says so, with a way to reload;
// the start goes on under it. While the saved data moves, its own progress covers the page (see BackupProgress).
export const Starting = () => {
  const moving = useAppSelector(state => state.backup.cover !== null);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (moving) {
      return undefined;
    }

    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);

    return () => window.clearTimeout(timer);
  }, [moving]);

  return slow && !moving ? <FailedScreen failure={SLOW} /> : null;
};
