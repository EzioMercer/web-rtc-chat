import { shownProfile } from '../../../core/profile/shownProfile.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import type { AppThunk } from '../../store.ts';
import { profileHashes } from './profileHashes.ts';

// Tells a contact which picture, name, mood, phone, description and birthday we show them now (by their hashes; a part
// hidden from them as none), so they can ask for a part if theirs is different, or remove it.
export const offerProfile = (id: string): AppThunk<Promise<void>> => async (_dispatch, getState) => {
  const { profile, contacts } = getState();
  const contact = contacts.list.find(c => c.id === id);

  if (contact) {
    sendControl(id, { t: ControlType.Profile, ...await profileHashes(shownProfile(profile, contact)) });
  }
};
