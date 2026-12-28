import type { PlainKey, Translate } from '../../core/i18n/types.ts';
import { RELAY_LIMIT_TEXT } from '../../core/webrtc/overRelayLimit.ts';
import { FileError } from '../../core/chat/types.ts';

const KEYS: Record<FileError, PlainKey> = {
  [FileError.Unknown]: 'file.error.unknown',
  [FileError.Interrupted]: 'file.error.interrupted',
  [FileError.LeftOut]: 'file.error.leftOut',
  [FileError.MissingInBackup]: 'file.error.missingInBackup',
  [FileError.TooBigForRelay]: 'file.error.tooBigForRelay',
  [FileError.MovedToRelay]: 'file.error.movedToRelay',
  [FileError.TooBigToReceive]: 'file.error.tooBigToReceive',
  [FileError.Damaged]: 'file.error.damaged',
  [FileError.MissingOnDevice]: 'file.missing',
  [FileError.NotOpened]: 'file.error.notOpened',
  [FileError.NotSaved]: 'file.error.notSaved',
  [FileError.NotSmaller]: 'file.error.notSmaller',
};

// Why a file failed, in words (a reason this version doesn't know: just "Failed").
export const fileErrorText = (t: Translate, error: FileError | undefined): string => (
  t(error === undefined ? KEYS[FileError.Unknown] : KEYS[error] ?? KEYS[FileError.Unknown], { limit: RELAY_LIMIT_TEXT })
);
