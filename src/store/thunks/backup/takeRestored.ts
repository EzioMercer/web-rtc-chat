import type { RestoredText } from '../../../core/backup/restoreText.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { removeLostContent } from '../../../core/history/removeLostContent.ts';
import { Permission } from '../../../core/privacy/types.ts';
import { historyLoaded } from '../../chat/chatSlice.ts';
import { contactsLoaded } from '../../contacts/contactsSlice.ts';
import { profileRestored } from '../../profile/profileSlice.ts';
import type { AppThunk } from '../../store.ts';
import { loadSavedChats } from '../app/loadSavedChats.ts';
import { setEveryoneMay } from '../privacy/setEveryoneMay.ts';
import { settleTimes } from '../time/settleTimes.ts';

// Puts what a restore just switched in (see restoreText) into the store: the contacts, our profile, and the chats, read
// from the saved data, or as they are for a temporary identity, which saves nothing.
export const takeRestored = (
  { contacts, profile, tellSeen, chats, replaced }: RestoredText,
): AppThunk<Promise<void>> => async (dispatch, getState) => {
  dispatch(contactsLoaded(contacts));

  const { profile: ours, chat } = getState();

  if (profile !== ours) {
    dispatch(profileRestored(profile));
  }

  if (isSaving()) {
    await dispatch(loadSavedChats());
    removeLostContent().catch((err: unknown) => console.warn('Leftover files go after the next unlock', err));
  } else {
    const kept = Object.entries(chat).filter(([id]) => !replaced.has(id));

    dispatch(historyLoaded({ ...Object.fromEntries(kept), ...chats }));
  }

  // Off in the backup: off here too, but for its exceptions (see restoredPermissions). A restore never turns it on.
  if (!tellSeen) {
    await dispatch(setEveryoneMay(Permission.ReadMarks, false));
  }

  dispatch(settleTimes());
};
