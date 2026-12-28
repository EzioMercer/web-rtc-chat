import { useEffect, useState } from 'react';
import { failureReport } from '../../../core/failure/failureReport.ts';
import { FailureKind } from '../../../core/failure/types.ts';
import { FailedScreen } from '../FailedScreen/FailedScreen.tsx';

// A start takes a second or two at most. After this long (ms) the empty page says so: a language still downloading
// on a very slow network, or a browser's storage that never answers.
const SLOW_MS = 20_000;

const SLOW = { kind: FailureKind.Slow, report: failureReport(new Error('The start takes long')) };

// While the app starts: nothing, as it is over in a moment. When it isn't, a page that says so, with a way to reload;
// the start goes on under it.
export const Starting = () => {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);

    return () => window.clearTimeout(timer);
  }, []);

  return slow ? <FailedScreen failure={SLOW} /> : null;
};
