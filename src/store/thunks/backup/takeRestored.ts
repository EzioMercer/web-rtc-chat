import type { RestoredText } from '../../../core/backup/restoreText.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { removeLostContent } from '../../../core/history/removeLostContent.ts';
import { historyLoaded } from '../../chat/chatSlice.ts';
import { contactsLoaded } from '../../contacts/contactsSlice.ts';
import { profileRestored } from '../../profile/profileSlice.ts';
import { restoredProfile } from '../../profile/restoredProfile.ts';
import { tellSeenChosen } from '../../settings/settingsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadSavedChats } from '../app/loadSavedChats.ts';
import { settleTimes } from '../time/settleTimes.ts';

// Puts what a restore just switched in (see restoreText) into the store: the contacts, our profile, and the chats, read
// from the saved data, or as they are for a temporary identity, which saves nothing.
export const takeRestored = (
  { contacts, profile, tellSeen, chats, replaced }: RestoredText,
): AppThunk<Promise<void>> => async (dispatch, getState) => {
  dispatch(contactsLoaded(contacts));

  const { profile: ours, chat } = getState();
  const restored = restoredProfile(ours, profile);

  if (restored !== ours) {
    dispatch(profileRestored(restored));
  }

  if (isSaving()) {
    await dispatch(loadSavedChats());
    removeLostContent().catch((err: unknown) => console.warn('Leftover files go after the next unlock', err));
  } else {
    const kept = Object.entries(chat).filter(([id]) => !replaced.has(id));

    dispatch(historyLoaded({ ...Object.fromEntries(kept), ...chats }));
  }

  // Off in the backup: off here too. A restore never turns it on.
  if (!tellSeen) {
    dispatch(tellSeenChosen(false));
  }

  dispatch(settleTimes());
};
