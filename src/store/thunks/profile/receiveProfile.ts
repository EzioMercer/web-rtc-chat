import { infoHash } from '../../../core/profile/infoHash.ts';
import { profileHash } from '../../../core/profile/profileHash.ts';
import { shownProfile } from '../../../core/profile/shownProfile.ts';
import type { ProfileInfo } from '../../../core/profile/types.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { type ProfileSignal, ControlType } from '../../../core/webrtc/types.ts';
import { infoReceived, pictureReceived } from '../../contacts/contactsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { profileHashes } from './profileHashes.ts';
import { profileInfo } from '../../../core/profile/profileInfo.ts';

const NO_INFO: ProfileInfo = { firstName: '', lastName: '', mood: '', phone: '', about: '', birthday: '' };

// A contact's profile hashes, with the parts we asked for; or their asking for parts of ours (see ProfileSignal).
// Only contacts take part. Each part they send was checked (see parseControl), and must match its hash.
export const receiveProfile = (id: string, signal: ProfileSignal): AppThunk<Promise<void>> => async (
  dispatch,
  getState,
) => {
  const contact = getState().contacts.list.find(c => c.id === id);

  const log = (text: string) => sessions.get(id)?.log(text);

  if (!contact) {
    return;
  }

  if (signal.t === ControlType.ProfileAsk) {
    const profile = shownProfile(getState().profile, contact);
    const ours = await profileHashes(profile);
    // A part that changed since they asked isn't sent: they have its new hash already and will ask again. A part
    // hidden from them is none, so it is never sent.
    const picture = profile.picture && signal.pictureHash === ours.pictureHash ? profile.picture : undefined;
    const info = ours.infoHash && signal.infoHash === ours.infoHash ? profileInfo(profile) : undefined;

    if (picture || info) {
      sendControl(id, { t: ControlType.Profile, ...ours, ...(picture ? { picture } : {}), ...(info ? { info } : {}) });
    }

    return;
  }

  const ask: { pictureHash?: string; infoHash?: string } = {};

  if (!signal.pictureHash) {
    if (contact.picture) {
      log('They removed their picture');
      dispatch(pictureReceived({ id, picture: null }));
    }
  } else if (signal.picture !== undefined) {
    if (signal.pictureHash === await profileHash(signal.picture)) {
      log('They sent a new picture');
      dispatch(pictureReceived({ id, picture: signal.picture }));
    }
  } else if (signal.pictureHash !== await profileHash(contact.picture)) {
    ask.pictureHash = signal.pictureHash;
  }

  const theirs: ProfileInfo = {
    firstName: contact.firstName ?? '',
    lastName: contact.lastName ?? '',
    mood: contact.mood ?? '',
    phone: contact.phone ?? '',
    about: contact.about ?? '',
    birthday: contact.birthday ?? '',
  };

  if (!signal.infoHash) {
    if (Object.values(theirs).some(Boolean)) {
      log('They removed their name, mood, phone number, description and birthday');
      dispatch(infoReceived({ id, info: NO_INFO }));
    }
  } else if (signal.info !== undefined) {
    if (signal.infoHash === await infoHash(signal.info)) {
      log('They sent a new name, mood, phone number, description or birthday');
      dispatch(infoReceived({ id, info: signal.info }));
    }
  } else if (signal.infoHash !== await infoHash(theirs)) {
    ask.infoHash = signal.infoHash;
  }

  if (ask.pictureHash || ask.infoHash) {
    sendControl(id, { t: ControlType.ProfileAsk, ...ask });
  }
};
