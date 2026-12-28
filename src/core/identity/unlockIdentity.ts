import type { Contact } from '../contacts/types.ts';
import { MissingFile } from '../failure/MissingFile.ts';
import { checkWasm } from '../storage/checkWasm.ts';
import { data } from '../storage/data.ts';
import { ValueName } from '../storage/engineTypes.ts';
import { readValue } from '../storage/readValue.ts';
import { loadContactKeys } from './loadContactKeys.ts';
import { openDataKey } from './openDataKey.ts';
import { readMeta } from './readMeta.ts';
import { vault } from './vault.ts';
import { AppError } from '../i18n/AppError.ts';

// Unlocks the vault, opens the saved data and returns the contact list.
export const unlockIdentity = async (passphrase?: string): Promise<Contact[]> => {
  const meta = await readMeta();

  if (!meta) {
    throw new AppError('errors.noIdentity');
  }

  checkWasm();

  const { dataKey, wrapKey } = await openDataKey(meta, passphrase);
  let contacts: Contact[] | null;

  try {
    await data.open(dataKey);
  } catch (err) {
    console.error('The saved data could not be opened', err);
    // These say themselves what to do about it.
    throw err instanceof MissingFile || err instanceof AppError ? err : new AppError('errors.dataNotOpened');
  }

  try {
    contacts = await readValue<Contact[]>(ValueName.Contacts);
  } catch {
    throw new AppError('errors.contactsDamaged');
  }

  if (!contacts) {
    throw new AppError('errors.noIdentity');
  }

  await loadContactKeys(dataKey, contacts);
  vault.mode = meta.mode;
  vault.meta = meta;
  vault.vaultKey = dataKey;
  vault.wrapKey = wrapKey;

  return contacts;
};
