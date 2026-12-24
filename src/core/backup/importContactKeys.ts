import { b64ToBytes } from '../crypto/b64ToBytes.ts';
import { seal } from '../crypto/seal.ts';
import { importSigningKey } from '../identity/importSigningKey.ts';
import type { ContactKey } from '../identity/types.ts';
import { vault } from '../identity/vault.ts';
import type { ContactRecord } from './types.ts';

// Our private keys for the contacts of a backup, by contact, locked with this identity's own key.
export const importContactKeys = async (records: ContactRecord[]): Promise<Map<string, ContactKey>> => {
  const keys = new Map<string, ContactKey>();

  for (const { contact, key } of records) {
    if (key && vault.vaultKey) {
      const pkcs8 = b64ToBytes(key);

      keys.set(contact.id, {
        publicKey: contact.myKey,
        signingKey: await importSigningKey(pkcs8),
        sealed: await seal(vault.vaultKey, pkcs8),
      });
      pkcs8.fill(0);
    }
  }

  return keys;
};
