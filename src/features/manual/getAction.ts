import { type ManualState, ManualStatus, ManualRole } from '../../store/manual/types.ts';
import type { PlainKey } from '../../core/i18n/types.ts';

export type Action = {
  label: PlainKey;
  disabled: boolean;
};

// Label and state of the single setup button, from the connection and whether the peer's code is filled in.
export const getAction = ({ role, status }: ManualState, hasPeerCode: boolean): Action => {
  if (status === ManualStatus.Generating || status === ManualStatus.Connecting) {
    return { label: 'common.pleaseWait', disabled: true };
  }

  if (role === ManualRole.Host) {
    return { label: 'manual.connect', disabled: !hasPeerCode || status !== ManualStatus.Waiting };
  }

  if (role === ManualRole.Client) {
    return { label: 'manual.waitingHost', disabled: true };
  }

  return { label: hasPeerCode ? 'manual.join' : 'manual.host', disabled: false };
};
