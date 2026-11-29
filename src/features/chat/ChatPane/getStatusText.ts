import type { TextRef } from '../../../core/i18n/types.ts';
import { formatLastConnected } from '../../../utils/formatLastConnected.ts';
import { SessionStatus } from '../../../store/sessions/types.ts';

// Under the contact's name, as other messengers show it: online, or when we were last connected to them (also while
// connecting, which the bar below the header tells).
export const getStatusText = (status: SessionStatus, lastConnected: number | null, today: number): TextRef => {
  if (status === SessionStatus.Connected) {
    return { key: 'status.online' };
  }

  return lastConnected === null ? { key: 'status.notConnected' } : formatLastConnected(lastConnected, today);
};
