import { importAesKey } from '../crypto/importAesKey.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { seal } from '../crypto/seal.ts';
import { checkWasm } from '../storage/checkWasm.ts';
import { data } from '../storage/data.ts';
import { kv } from '../storage/kv.ts';
import { contactKeys } from './contactKeys.ts';
import { keyForChoice } from './keyForChoice.ts';
import { saveContacts } from './saveContacts.ts';
import { STORAGE_KEYS } from './storageKeys.ts';
import { type ProtectionChoice, type StoredMeta, ProtectionMode } from './types.ts';
import { vault } from './vault.ts';

// First launch (or a restored backup): a new data key, protected the way the user chose, and an empty contact list.
// Keys come later, one for each contact. The saved data starts empty (anything left there belonged to no identity
// that can be opened). With `save` false the identity isn't written yet (a restore writes it once it is done).
export const createIdentity = async (choice: ProtectionChoice, save = true) => {
  const temporary = choice.mode === ProtectionMode.Temporary;

  if (!temporary) {
    checkWasm('errors.noWasmSave');
  }

  const { key: wrapKey, meta: keyMeta } = await keyForChoice(choice);
  const raw = randomBytes(32);
  const meta: StoredMeta | null = temporary
    ? null
    : { version: 1, mode: choice.mode, dataKey: await seal(wrapKey, raw), ...keyMeta };
  const dataKey = await importAesKey(raw);

  raw.fill(0);

  if (meta) {
    await data.open(dataKey, true);
  }

  contactKeys.clear();
  vault.mode = choice.mode;
  vault.meta = meta;
  vault.vaultKey = dataKey;
  vault.wrapKey = temporary ? null : wrapKey;

  if (meta && save) {
    await saveContacts([]);
    // Last: the identity exists once this is written.
    await kv.set(STORAGE_KEYS.meta, meta);
  }
};
