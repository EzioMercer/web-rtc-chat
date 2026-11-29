import type { TextRef } from '../i18n/types.ts';

// Why recording couldn't start, for the user.
export const recordErrorText = (err: unknown, video: boolean): TextRef => {
  const name = err instanceof DOMException ? err.name : '';

  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return { key: video ? 'record.cameraBlocked' : 'record.micBlocked' };
  }

  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return { key: video ? 'record.noCamera' : 'record.noMic' };
  }

  if (name === 'NotReadableError' || name === 'AbortError') {
    return { key: video ? 'record.cameraBusy' : 'record.micBusy' };
  }

  return err instanceof Error && err.message
    ? { key: 'record.failed', values: { detail: err.message } }
    : { key: 'record.failedUnknown' };
};
