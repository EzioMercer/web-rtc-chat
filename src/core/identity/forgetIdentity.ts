import { data } from '../storage/data.ts';
import { contactKeys } from './contactKeys.ts';
import { vault } from './vault.ts';

// Forgets a new identity whose restore failed, so the setup screen starts clean (what it saved is deleted when the
// next identity is made).
export const forgetIdentity = () => {
  data.close();
  vault.mode = null;
  vault.meta = null;
  vault.vaultKey = null;
  vault.wrapKey = null;
  contactKeys.clear();
};
