import { report } from '../report.mjs';
import { soon } from './soon.mjs';

// Waits until `test` comes true, `seconds` at most. False if it doesn't; `what` is then printed.
export const waitFor = async (what, seconds, test) => {
  const came = await soon(test, seconds * 1000);

  if (!came) {
    report.problem(`timed out: ${what}`);
  }

  return came;
};
