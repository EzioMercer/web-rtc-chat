import { getDeviceKey } from './getDeviceKey.ts';
import { getPasskeyKey } from './passkey/getPasskeyKey.ts';
import { derivePassphraseKey } from './passphrase/derivePassphraseKey.ts';
import { type StoredMeta, ProtectionMode } from './types.ts';
import { AppError } from '../i18n/AppError.ts';

// Gets back the key that encrypts the saved identity: asks for the passkey or uses the passphrase.
export const keyForMeta = async (meta: StoredMeta, passphrase?: string): Promise<CryptoKey> => {
  switch (meta.mode) {
    case ProtectionMode.Passkey:
      if (!meta.credentialId || !meta.prfSalt) {
        throw new AppError('errors.identityDamaged');
      }

      return getPasskeyKey(meta.credentialId, meta.prfSalt);
    case ProtectionMode.Passphrase:
      if (!meta.argonSalt || passphrase === undefined) {
        throw new AppError('errors.enterPassphrase');
      }

      return derivePassphraseKey(passphrase, meta.argonSalt);
    case ProtectionMode.Device:
      return getDeviceKey(false);
  }
};
