import { ProtectionMode } from '../../../core/identity/types.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';

export const MODE_KEYS: Record<ProtectionMode, PlainKey> = {
  [ProtectionMode.Passkey]: 'protection.mode.passkey',
  [ProtectionMode.Passphrase]: 'protection.mode.passphrase',
  [ProtectionMode.Device]: 'protection.mode.device',
  [ProtectionMode.Temporary]: 'protection.mode.temporary',
};
