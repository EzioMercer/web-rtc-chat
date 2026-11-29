import { type ManualState, ManualStatus, ManualRole } from '../../store/manual/types.ts';
import type { PlainKey } from '../../core/i18n/types.ts';

// What to do next, shown under the setup form.
export const getHint = ({ role, status }: ManualState): PlainKey | null => {
  if (status === ManualStatus.Connecting) {
    return 'manual.hint.connecting';
  }

  if (role === ManualRole.Host) {
    return 'manual.hint.host';
  }

  if (role === ManualRole.Client) {
    return 'manual.hint.client';
  }

  return null;
};
