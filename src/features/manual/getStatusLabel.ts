import { type ManualState, ManualStatus, ManualRole } from '../../store/manual/types.ts';
import type { PlainKey } from '../../core/i18n/types.ts';

export const getStatusLabel = ({ role, status }: ManualState): PlainKey => {
  switch (status) {
    case ManualStatus.Generating:
      return 'manual.status.generating';
    case ManualStatus.Waiting:
      return role === ManualRole.Host ? 'manual.status.waitingReply' : 'manual.status.waitingHost';
    case ManualStatus.Connecting:
      return 'manual.status.connecting';
    case ManualStatus.Connected:
      return 'manual.status.connected';
    case ManualStatus.Disconnected:
      return 'manual.status.disconnected';
    case ManualStatus.Failed:
      return 'manual.status.failed';
    default:
      return 'manual.status.idle';
  }
};
