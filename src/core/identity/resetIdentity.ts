import { data } from '../storage/data.ts';
import { early } from '../storage/early.ts';
import { kv } from '../storage/kv.ts';
import { vault } from './vault.ts';

// Deletes everything saved on this device: identity, contacts, chats, files and the map. The vault is let go first,
// so nothing finishing meanwhile (a time check saving the clock) writes again; the page reloads after.
export const resetIdentity = async () => {
  vault.meta = null;
  vault.vaultKey = null;
  early.theme.write(null);
  await kv.clear();
  await data.wipe();
};
