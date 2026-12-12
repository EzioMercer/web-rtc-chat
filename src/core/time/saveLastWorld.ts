import { isSaving } from '../history/isSaving.ts';
import { data } from '../storage/data.ts';
import { ValueName } from '../storage/engineTypes.ts';
import { setValue } from '../storage/setValue.ts';
import { clockState } from './clockState.ts';
import { now } from './now.ts';

// Saves the latest world time known (encrypted, with the identity's data), for the next page load: what is stamped
// there before its first check can't be before it (see Unsure). Temporary identities save nothing.
export const saveLastWorld = async () => {
  if (clockState.world !== null) {
    clockState.lastWorld = Math.max(clockState.lastWorld, now());
  }

  if (isSaving() && clockState.lastWorld > 0) {
    await data.write([setValue(ValueName.Clock, { lastWorld: clockState.lastWorld })]);
  }
};
