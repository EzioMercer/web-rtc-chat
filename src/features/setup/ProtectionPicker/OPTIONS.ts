import type { PlainKey } from '../../../core/i18n/types.ts';
import { ProtectionMode } from '../../../core/identity/types.ts';

export const OPTIONS: { mode: ProtectionMode; title: PlainKey; text: PlainKey }[] = [
  { mode: ProtectionMode.Passkey, title: 'protection.passkey.title', text: 'protection.passkey.text' },
  { mode: ProtectionMode.Passphrase, title: 'protection.passphrase.title', text: 'protection.passphrase.text' },
  { mode: ProtectionMode.Device, title: 'protection.device.title', text: 'protection.device.text' },
  { mode: ProtectionMode.Temporary, title: 'protection.temporary.title', text: 'protection.temporary.text' },
];
