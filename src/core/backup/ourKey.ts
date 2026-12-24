import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { unseal } from '../crypto/unseal.ts';
import { contactKeys } from '../identity/contactKeys.ts';
import { vault } from '../identity/vault.ts';

// Our private key for contact `id`, as it goes into a backup.
export const ourKey = async (id: string): Promise<string | null> => {
  const key = contactKeys.get(id);

  if (!key || !vault.vaultKey) {
    return null;
  }

  const pkcs8 = await unseal(vault.vaultKey, key.sealed);
  const b64 = bytesToB64(pkcs8);

  pkcs8.fill(0);

  return b64;
};
