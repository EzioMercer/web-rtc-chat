import { StorageClosed } from '../storage/StorageClosed.ts';
import { failureReport } from './failureReport.ts';
import { MissingFile } from './MissingFile.ts';
import { type Failure, FailureKind } from './types.ts';

const kindOf = (err: unknown): FailureKind => {
  if (err instanceof StorageClosed) {
    return FailureKind.Storage;
  }

  return err instanceof MissingFile ? FailureKind.MissingFile : FailureKind.Other;
};

// What was thrown, as what to show for it (see FailureAdvice).
export const failureOf = (err: unknown): Failure => ({ kind: kindOf(err), report: failureReport(err) });
