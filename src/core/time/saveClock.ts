import { isSaving } from '../history/isSaving.ts';
import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import { kv } from '../storage/kv.ts';
import { clockState } from './clockState.ts';

// Saves the difference between the world's time and the device clock's (see clockState), for the next page load,
// before its unlock. Only while an identity is saved on the device: the setup screen and temporary identities save
// nothing, and nothing comes back after Delete everything.
export const saveClock = () => {
  if (isSaving() && clockState.everChecked) {
    kv.set(STORAGE_KEYS.clock, clockState.offset).catch((err: unknown) => console.warn('Clock not saved', err));
  }
};
