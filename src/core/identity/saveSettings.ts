import type { SettingsState } from '../../store/settings/types.ts';
import { isSaving } from '../history/isSaving.ts';
import { data } from '../storage/data.ts';
import { ValueName } from '../storage/engineTypes.ts';
import { setValue } from '../storage/setValue.ts';

// Saves this device's settings, like the contacts. Temporary identities save nothing.
export const saveSettings = async (settings: SettingsState) => {
  if (isSaving()) {
    await data.write([setValue(ValueName.Settings, settings)]);
  }
};
